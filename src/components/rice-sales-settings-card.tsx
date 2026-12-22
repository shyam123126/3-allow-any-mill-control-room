import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/lib/language";
import { useRoles, useSession } from "@/lib/auth";
import { RICE_SALES_SETTINGS_QUERY_KEY, useSellUnpolishedRice } from "@/lib/use-rice-sales-settings";
import {
  ISSUE_TO_PRODUCTION_KINDS,
  setIssueToProductionKind,
  type IssueToProductionKind,
} from "@/lib/issue-to-production";
import { ISSUE_TO_PRODUCTION_QUERY_KEY, useIssueToProductionKinds } from "@/lib/use-issue-to-production-kinds";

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

  const issueKinds = useIssueToProductionKinds();
  const saveKinds = useMutation({
    mutationFn: async (kinds: IssueToProductionKind[]) => {
      const { error } = await supabase
        .from("mill_settings")
        .upsert({ id: 1, issue_to_production_kinds: kinds }, { onConflict: "id" });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ISSUE_TO_PRODUCTION_QUERY_KEY });
      toast.success(t("Issue to Production setting saved"));
    },
    onError: () => toast.error(t("The Issue to Production setting could not be saved.")),
  });

  return (
    <>
    <Card className="mt-4 p-4">
      <h2 className="text-base font-semibold">{t("Issue to Production")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("The kinds of storage Issue to Production can load paddy into. At least one stays on.")}
      </p>
      <div className="mt-3 grid gap-2">
        {ISSUE_TO_PRODUCTION_KINDS.map((kind) => {
          const on = issueKinds.includes(kind.key);
          return (
            <label
              key={kind.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border p-3"
            >
              <span className="min-w-0 text-sm font-medium">{t(kind.title)}</span>
              <Switch
                aria-label={t(kind.title)}
                checked={on}
                disabled={!isOwner || saveKinds.isPending || (on && issueKinds.length === 1)}
                onCheckedChange={(next) => saveKinds.mutate(setIssueToProductionKind(issueKinds, kind.key, next))}
              />
            </label>
          );
        })}
      </div>
      {!isOwner && (
        <p className="mt-3 text-xs text-muted-foreground">{t("Only the Owner can change this.")}</p>
      )}
    </Card>
    <Card className="mt-4 p-4">
      <h2 className="text-base font-semibold">{t("Sales")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Finished rice can be sold from wherever it is kept: a final rice silo, a rice silo or a godown silo.")}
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
    </>
  );
}
