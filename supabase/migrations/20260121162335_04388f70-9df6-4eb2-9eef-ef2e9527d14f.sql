-- Drop ALL existing storage policies for invoices bucket
DROP POLICY IF EXISTS "Authenticated users can upload invoices" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view invoices" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own invoices" ON storage.objects;
DROP POLICY IF EXISTS "Team members can view invoices from storage" ON storage.objects;
DROP POLICY IF EXISTS "Team members can upload invoices to storage" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload to own folder" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own uploaded files" ON storage.objects;

-- Create restrictive SELECT policy that checks team membership
CREATE POLICY "Team members can view invoices from storage"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'invoices' 
  AND auth.uid() IS NOT NULL
  AND (
    -- User uploaded this file (check first folder is their user ID)
    auth.uid()::text = (storage.foldername(name))[1]
    OR
    -- User is team member with access to this invoice via database record
    EXISTS (
      SELECT 1 FROM public.invoices i
      JOIN public.team_members tm ON tm.team_id = i.team_id
      WHERE i.file_path = name
      AND tm.user_id = auth.uid()
      AND tm.status = 'active'
    )
    OR
    -- User is team owner
    EXISTS (
      SELECT 1 FROM public.invoices i
      JOIN public.teams t ON t.id = i.team_id
      WHERE i.file_path = name
      AND t.owner_id = auth.uid()
    )
  )
);

-- Create restrictive INSERT policy - users can only upload to their own folder
CREATE POLICY "Authenticated users can upload to own folder"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'invoices' 
  AND auth.uid() IS NOT NULL
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Create restrictive DELETE policy - users can only delete their own uploads
CREATE POLICY "Users can delete own uploaded files"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'invoices'
  AND auth.uid() IS NOT NULL
  AND auth.uid()::text = (storage.foldername(name))[1]
);