import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { toast } from "sonner";
import { DEFAULT_CURRENCY, normalizeCurrency } from "@/lib/currency";

interface Team {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  base_currency: string | null;
}

interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: string;
  invited_email: string | null;
  status: string;
  created_at: string;
}

export function useTeam() {
  const { user } = useAuth();
  const [team, setTeam] = useState<Team | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchOrCreateTeam();
    }
  }, [user]);

  const fetchOrCreateTeam = async () => {
    if (!user) return;

    try {
      // First, check if user owns a team
      const { data: ownedTeam, error: ownedError } = await supabase
        .from("teams")
        .select("*")
        .eq("owner_id", user.id)
        .maybeSingle();

      if (ownedError) throw ownedError;

      if (ownedTeam) {
        setTeam(ownedTeam);
        await fetchMembers(ownedTeam.id);
        setLoading(false);
        return;
      }

      // Check if user is a member of any team
      const { data: membership, error: memberError } = await supabase
        .from("team_members")
        .select("team_id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .maybeSingle();

      if (memberError) throw memberError;

      if (membership) {
        const { data: memberTeam, error: teamError } = await supabase
          .from("teams")
          .select("*")
          .eq("id", membership.team_id)
          .single();

        if (teamError) throw teamError;

        setTeam(memberTeam);
        await fetchMembers(memberTeam.id);
        setLoading(false);
        return;
      }

      // Create a new team for the user
      const { data: newTeam, error: createError } = await supabase
        .from("teams")
        .insert({
          name: "My Team",
          owner_id: user.id,
          base_currency: DEFAULT_CURRENCY
        })
        .select()
        .single();

      if (createError) throw createError;

      // Add owner as team member
      await supabase.from("team_members").insert({
        team_id: newTeam.id,
        user_id: user.id,
        role: "owner",
        status: "active",
        joined_at: new Date().toISOString()
      });

      setTeam(newTeam);
      await fetchMembers(newTeam.id);
    } catch (error) {
      console.error("Error fetching/creating team:", error);
      toast.error("Failed to load team");
    } finally {
      setLoading(false);
    }
  };

  const fetchMembers = async (teamId: string) => {
    const { data, error } = await supabase
      .from("team_members")
      .select("*")
      .eq("team_id", teamId);

    if (error) {
      console.error("Error fetching members:", error);
      return;
    }

    setMembers(data || []);
  };

  const inviteMember = async (email: string) => {
    if (!team || !user) return { error: new Error("No team found") };

    try {
      // Check if already invited
      const existing = members.find(m => m.invited_email === email);
      if (existing) {
        return { error: new Error("This email has already been invited") };
      }

      const { data, error } = await supabase
        .from("team_members")
        .insert({
          team_id: team.id,
          user_id: user.id, // Temporary, will be updated when user joins
          invited_email: email,
          role: "member",
          status: "pending",
          invited_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;

      setMembers([...members, data]);
      toast.success(`Invited ${email} to the team`);
      return { error: null };
    } catch (error) {
      console.error("Error inviting member:", error);
      return { error: error as Error };
    }
  };

  const removeMember = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from("team_members")
        .delete()
        .eq("id", memberId);

      if (error) throw error;

      setMembers(members.filter(m => m.id !== memberId));
      toast.success("Member removed from team");
    } catch (error) {
      console.error("Error removing member:", error);
      toast.error("Failed to remove member");
    }
  };

  const updateTeamName = async (name: string) => {
    if (!team) return;

    try {
      const { error } = await supabase
        .from("teams")
        .update({ name })
        .eq("id", team.id);

      if (error) throw error;

      setTeam({ ...team, name });
      toast.success("Team name updated");
    } catch (error) {
      console.error("Error updating team name:", error);
      toast.error("Failed to update team name");
    }
  };

  const updateTeamCurrency = async (currency: string) => {
    if (!team) return;

    const normalized = normalizeCurrency(currency);

    try {
      const { error } = await supabase
        .from("teams")
        .update({ base_currency: normalized })
        .eq("id", team.id);

      if (error) throw error;

      setTeam({ ...team, base_currency: normalized });
      toast.success("Base currency updated");
    } catch (error) {
      console.error("Error updating base currency:", error);
      toast.error("Failed to update base currency");
    }
  };

  return {
    team,
    members,
    loading,
    inviteMember,
    removeMember,
    updateTeamName,
    updateTeamCurrency,
    isOwner: team?.owner_id === user?.id,
    refetch: fetchOrCreateTeam
  };
}
