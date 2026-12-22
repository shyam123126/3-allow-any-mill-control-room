import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveIssueToProductionKinds, type IssueToProductionKind } from "./issue-to-production";

export const ISSUE_TO_PRODUCTION_QUERY_KEY = ["mill-settings-issue-to-production"] as const;

/** The kinds of container Issue to Production offers, as picked in Settings. */
export function useIssueToProductionKinds(): IssueToProductionKind[] {
  const { data } = useQuery({
    queryKey: ISSUE_TO_PRODUCTION_QUERY_KEY,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mill_settings")
        .select("issue_to_production_kinds")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      return resolveIssueToProductionKinds(data?.issue_to_production_kinds);
    },
  });
  return data ?? ["paddy_silo"];
}
