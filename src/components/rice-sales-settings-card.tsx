import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/lib/language";
import { useRoles, useSession } from "@/lib/auth";
import { RICE_SALES_SETTINGS_QUERY_KEY, useSellUnpolishedRice } from "@/lib/use-rice-sales-settings";

/** Settings: what rice Sales may load. */
export function RiceSalesSettingsCard() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const { data: roles = [] } = useRoles(user);
  const isOwner = (roles ?? []).includes("owner");
  const allowUnpolished = useSellUnpolishedRice();
  const save = useMutation({
    mutationFn: async (on: boolean) => {
      const { error } = await supabase
        .from("mill_settings")
        .upsert({ id: 1, sell_unpolished_rice: on }, { onConflict: "id" });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: RICE_SALES_SETTINGS_QUERY_KEY });
      toast.success(t("Sales setting saved"));
    },
    onError: () => toast.error(t("The sales setting could not be saved.")),
  });

  return (
    <Card className="mt-4 p-4">
      <h2 className="text-base font-semibold">{t("Sales")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Finished rice can be sold from the places chosen above.")}
      </p>
      <label className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border p-3">
        <span className="min-w-0">
          <span className="block text-sm font-medium">{t("Sell unpolished rice")}</span>
          <span className="block text-xs text-muted-foreground">
            {t("When on, Sales also offers rice that is still in a Rice Silo and has not been polished.")}
          </span>
        </span>
        <Switch
          aria-label={t("Sell unpolished rice")}
          checked={allowUnpolished}
          disabled={!isOwner || save.isPending}
          onCheckedChange={(on) => save.mutate(on)}
        />
      </label>
      {!isOwner && (
        <p className="mt-3 text-xs text-muted-foreground">{t("Only the Owner can change this.")}</p>
      )}
    </Card>
  );
}
