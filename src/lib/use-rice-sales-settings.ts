import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const RICE_SALES_SETTINGS_QUERY_KEY = ["mill-settings-rice-sales"] as const;

/** Whether the mill allows unpolished rice in a rice silo to be sold. Off until Settings turns it on. */
export function useSellUnpolishedRice(): boolean {
  const { data } = useQuery({
    queryKey: RICE_SALES_SETTINGS_QUERY_KEY,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mill_settings")
        .select("sell_unpolished_rice")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      return data?.sell_unpolished_rice ?? false;
    },
  });
  return data ?? false;
}
