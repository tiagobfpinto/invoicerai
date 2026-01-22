-- Create a SECURITY DEFINER function to check team membership without triggering RLS
CREATE OR REPLACE FUNCTION public.is_team_member(check_team_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM team_members
    WHERE team_id = check_team_id
    AND user_id = auth.uid()
    AND status = 'active'
  );
$$;

-- Create a SECURITY DEFINER function to check if user is team owner
CREATE OR REPLACE FUNCTION public.is_team_owner(check_team_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM teams
    WHERE id = check_team_id
    AND owner_id = auth.uid()
  );
$$;

-- Drop the problematic policies on team_members
DROP POLICY IF EXISTS "Team members can view members of their teams" ON public.team_members;
DROP POLICY IF EXISTS "Team owners and admins can add members" ON public.team_members;
DROP POLICY IF EXISTS "Members can update their own membership" ON public.team_members;

-- Recreate SELECT policy without self-reference (use function instead)
CREATE POLICY "Team members can view members of their teams"
ON public.team_members FOR SELECT
USING (
  public.is_team_owner(team_id) OR public.is_team_member(team_id)
);

-- Recreate INSERT policy without self-reference
CREATE POLICY "Team owners can add members"
ON public.team_members FOR INSERT
WITH CHECK (
  public.is_team_owner(team_id)
);

-- Recreate UPDATE policy
CREATE POLICY "Members can update their own membership"
ON public.team_members FOR UPDATE
USING (
  user_id = auth.uid() OR public.is_team_owner(team_id)
);

-- Add DELETE policy for team owners
CREATE POLICY "Team owners can remove members"
ON public.team_members FOR DELETE
USING (
  public.is_team_owner(team_id) OR user_id = auth.uid()
);