import { createFileRoute } from "@tanstack/react-router";
import { useProcesses } from "@/lib/use-processes";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { supabase } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { sentenceCaseProcess } from "@/lib/format";
import { StorageActivityCard } from "@/components/storage-activity-card";
import { MillAnalysisDialog } from "@/components/mill-analysis-dialog";
import { MillBatchReportLink, millProcessText } from "@/components/mill-batch-report";
import { lotsFromInventory, useMismatchGuard } from "@/components/grain-mismatch-guard";
import { QuickFillChips } from "@/components/quick-fill-chips";
import { useLanguage } from "@/lib/language";
import { getIntlLocale } from "@/lib/language-settings";
import { MILL_SOURCE, storePlan, type StoreDestination, type StoreRow } from "@/lib/mill-batches";
import { PLACE_KIND_LABELS, placeEntries, storageEntries, storageMoveLots } from "@/lib/storage-moves";
import { DESTINATION_TYPES, allowedDestinations } from "@/lib/transfer-rules";
import { useTransferRules } from "@/lib/use-transfer-rules";
import { ActiveTransferAdjustments } from "@/components/transfer-adjustments";
import { flushTransferAdjustments } from "@/lib/transfer-adjustment-saves";
import { useRiceLotRecords } from "@/lib/use-rice-lots";

export const Route = createFileRoute("/_authenticated/mill")({
  head: () => ({ meta: [{ title: "Mill — Rice Mill Ops" }] }),
  component: MillPage,
});

type Place = { id: string; name: string; type: string; quantity: number | null; capacity: number | null; activity_status?: string | null };

type MillTransfer = {
  id: string;
  source_silo_id: string;
  quantity: number;
  batch_number: string;
  variety: string;
  process: string;
  status: "issued" | "completed";
  issued_at: string;
  completed_at?: string | null;
  mill_analysis_records?: Array<Record<string, any>>;
  mill_batch_sources?: Array<Record<string, any>>;
  mill_batch_destinations?: Array<Record<string, any>>;
};

function MillPage() {
  const { t } = useLanguage();
  useProcesses();
  const rules = useTransferRules();
  const mismatch = useMismatchGuard();
  const [tab, setTab] = useState("issue");
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [issueQuantity, setIssueQuantity] = useState("");
  const [analysisTransfer, setAnalysisTransfer] = useState<MillTransfer | null>(null);
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const queryClient = useQueryClient();

  const { data: places = [] } = useQuery<Place[]>({
    queryKey: ["mill-places"],
    queryFn: async () =>
      (await supabase.from("storage_places").select("id,name,type,quantity,capacity,activity_status").order("name")).data ?? [],
    refetchInterval: 5000,
  });
  // The same records, under the same keys, as the Silos screen reads for what a place holds.
  const { data: dryingEvents = [] } = useQuery({
    queryKey: ["silos-drying-events"],
    queryFn: async () =>
      (
        await supabase
          .from("drying_events")
          .select(
            "id, qty, status, dryer_id, paddy_silo_id, unload_silo_id, plant_batch_id, drying_session_id, dried_plant_batch_id, cooked_plant_batch_id, paddy_issued_for_production_id, dried_plant_batches(batch_number), created_at, unloaded_at, process, variety, process_done, rice_stage, issued_group_key, paddy_issued_for_production!drying_events_paddy_issued_for_production_id_fkey(issue_name, process, paddy_batches(batch_number, owner_name, variety, paddy_intakes(lot_number)))",
          )
          .order("created_at", { ascending: false })
      ).data ?? [],
  });
  const { data: issued = [] } = useQuery({
    queryKey: ["silos-issued"],
    queryFn: async () =>
      (
        await supabase
          .from("paddy_issued_for_production")
          .select(
            "id, issue_name, process, issued_at, paddy_batches(id, batch_number, owner_name, owner_type, variety, paddy_intakes(lot_number)), production_runs!paddy_issued_for_production_id(paddy_used_qtl, created_at, paddy_silo_id)",
          )
          .order("issued_at", { ascending: false })
      ).data ?? [],
  });
  const riceRecords = useRiceLotRecords(true);
  const records = useMemo(() => ({ ...riceRecords, issued, dryingEvents }), [riceRecords, issued, dryingEvents]);
  const { data: transfers = [] } = useQuery<MillTransfer[]>({
    queryKey: ["mill-transfers"],
    queryFn: async () =>
      (
        await supabase
          .from("mill_transfers")
          .select(
            "*,mill_analysis_records(*),mill_batch_sources(id,quantity,batch_name,variety,process,plant_batch_id,dried_plant_batch_id,cooked_plant_batch_id,paddy_batches(batch_number)),mill_batch_destinations(id,quantity,storage_place_id,storage_places(name,type))",
          )
          .order("issued_at", { ascending: false })
      ).data ?? [],
  });

  const millSilos = places.filter((place) => place.type === "mill_paddy_silo");
  const selectedSource = millSilos.find((silo) => String(silo.id) === String(selectedSourceId)) ?? null;
  const sourceEntries = useMemo(
    () => (selectedSource ? storageEntries(selectedSource, records) : []),
    [selectedSource, records],
  );
  const sourceQuantity = Number(selectedSource?.quantity || 0);
  const issueQty = Number(issueQuantity || 0);
  // Where the rice of a Mill Batch may be stored: what Settings allows "From Mill".
  const destinations = useMemo(
    () => allowedDestinations(rules, MILL_SOURCE, places.filter((place) => DESTINATION_TYPES.includes(place.type))),
    [rules, places],
  );
  const goingToMill = transfers.filter((transfer) => transfer.status === "issued");
  const transferredBatches = transfers.filter((transfer) => transfer.status === "completed");
  const refresh = () => {
    for (const key of [
      "mill-places",
      "mill-transfers",
      "mill-batch-report",
      "silos-drying-events",
      "silos-storage-places",
      "silos-godown-lot-inventory",
      "storage-recent-activity",
    ])
      queryClient.invalidateQueries({ queryKey: [key] });
  };

  const issueToMill = useMutation({
    mutationFn: async () => {
      if (!selectedSource) throw new Error(t("Select a Mill paddy silo"));
      const { data: transferId, error } = await supabase.rpc("issue_mill_batch", {
        p_source_silo_id: selectedSource.id,
        p_lots: storageMoveLots(sourceEntries, issueQty),
      });
      if (error) throw error;
      const { data: created } = await supabase.from("mill_transfers").select("batch_number").eq("id", transferId).maybeSingle();
      return String(created?.batch_number ?? "");
    },
    onSuccess: (name) => {
      toast.success(name ? `${t("Issued to the mill as")} ${name}` : t("Issued to Mill"));
      setSelectedSourceId(null);
      setIssueQuantity("");
      setTab("going");
      refresh();
    },
    onError: (error: any) => toast.error(error.message || "Failed to issue to Mill"),
  });

  const completeTransfer = useMutation({
    mutationFn: async ({ transferId, rows }: { transferId: string; rows: StoreDestination[] }) => {
      const { error } = await supabase.rpc("complete_mill_batch", { p_mill_transfer_id: transferId, p_destinations: rows });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t("Rice stored")); refresh(); },
    onError: (error: any) => toast.error(error.message || "Failed to store the rice"),
  });

  /** Stores the rice of one Mill Batch, warning first when a place already holds different grain. */
  const storeRice = (transfer: MillTransfer, rows: StoreDestination[]) => {
    const main = [...(transfer.mill_batch_sources ?? [])].sort((a, b) => Number(b.quantity) - Number(a.quantity))[0];
    const stored = rows.reduce((sum, row) => sum + row.quantity, 0);
    return mismatch.run(
      {
        movement: "Mill to Storage",
        incoming: [
          {
            variety: transfer.variety === "—" ? "" : transfer.variety,
            process: transfer.process,
            batchId: main?.cooked_plant_batch_id ?? main?.dried_plant_batch_id ?? main?.plant_batch_id ?? null,
            quantity: stored,
          },
        ],
        destinations: rows.map((row) => {
          const place = places.find((entry) => String(entry.id) === row.place_id);
          return {
            id: row.place_id,
            name: place?.name ?? "—",
            inside: place ? lotsFromInventory(placeEntries(place, records)) : [],
          };
        }),
      },
      () => completeTransfer.mutateAsync({ transferId: transfer.id, rows }),
    );
  };

  const saveAnalysis = async (payload: any) => {
    setSavingAnalysis(true);
    try {
      const { error } = await supabase.rpc("record_mill_analysis", {
        p_mill_transfer_id: payload.transferId,
        p_stage: payload.stage,
        p_broken: payload.broken,
        p_rice: payload.rice,
        p_discolour_grain: payload.discolourGrain,
        p_moisture: payload.moisture,
      });
      if (error) throw error;
      toast.success(t("Mill analysis saved"));
      setAnalysisTransfer(null);
      refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to save Mill analysis");
    } finally { setSavingAnalysis(false); }
  };

  const transferCard = (transfer: MillTransfer, canComplete: boolean) => {
    const analysis = transfer.mill_analysis_records ?? [];
    const sources = transfer.mill_batch_sources ?? [];
    const stored = transfer.mill_batch_destinations ?? [];
    return (
      <Card key={transfer.id} className="p-4" data-testid={`mill-batch-${transfer.batch_number}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-lg font-semibold">{transfer.batch_number}</div>
            <div className="mt-1 text-sm text-muted-foreground">{transfer.quantity} {' '}{t("ton •")}{' '}{transfer.variety || "—"} • {millProcessText(transfer.process)}</div>
            <div className="mt-1 text-xs text-muted-foreground">{t("Issued:")}{' '}{new Date(transfer.issued_at).toLocaleString(getIntlLocale())}</div>
          </div>
          <Button variant="outline" onClick={() => setAnalysisTransfer(transfer)}>{t("Analysis")}{analysis.length ? ` (${analysis.length})` : ""}</Button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4 rounded-md border border-border bg-muted/50 p-3 text-sm">
          <div><div className="text-xs text-muted-foreground">{t("Batch")}</div><div className="font-medium">{transfer.batch_number}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("Into the mill")}</div><div className="font-medium">{transfer.quantity} {' '}{t("ton")}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("Variety")}</div><div className="font-medium">{transfer.variety || "—"}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("Process")}</div><div className="font-medium">{millProcessText(transfer.process)}</div></div>
        </div>
        <div className="mt-3 text-sm">
          <span className="text-muted-foreground">{t("Paddy batches inside")}: </span>
          {sources.length
            ? sources.map((source) => `${source.paddy_batches?.batch_number || source.batch_name || t("Paddy batch")} (${Number(source.quantity)} ${t("ton")})`).join(", ")
            : "—"}
        </div>
        <MillBatchReportLink name={transfer.batch_number} className="mt-1 text-sm" />
        {stored.length ? (
          <div className="mt-3 text-sm">
            <span className="text-muted-foreground">{t("Rice stored in")}: </span>
            {stored.map((row) => `${row.storage_places?.name ?? "—"} (${Number(row.quantity)} ${t("ton")})`).join(", ")}
          </div>
        ) : null}
        {analysis.length ? <div className="mt-3 text-xs text-muted-foreground">{t("Analysis recorded:")}{' '}{analysis.map((item: any) => item.stage).join(", ")}</div> : <div className="mt-3 text-xs text-muted-foreground">{t("No analysis recorded")}</div>}
        {canComplete ? null : (
          <div className="mt-3">
            <ActiveTransferAdjustments
              workflow="mill"
              workflowId={transfer.id}
              sourceTypes={[MILL_SOURCE]}
              done
              destinations={stored.map((row) => ({ id: String(row.storage_place_id ?? ""), name: row.storage_places?.name ?? "—", quantity: Number(row.quantity) }))}
            />
          </div>
        )}
        {canComplete ? (
          <StoreRice
            transfer={transfer}
            places={destinations}
            busy={completeTransfer.isPending}
            onStore={(rows) => storeRice(transfer, rows)}
          />
        ) : null}
      </Card>
    );
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("Mill")} description={t("Move material through the Mill.")} />
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="issue">{t("ISSUE TO MILL")}</TabsTrigger>
          <TabsTrigger value="going">{t("GOING TO MILL")}</TabsTrigger>
          <TabsTrigger value="transferred">{t("TRANSFERRED BATCHES")}</TabsTrigger>
        </TabsList>
        <TabsContent value="issue" className="space-y-4">
          <Card className="p-4"><div className="mb-3 text-sm text-muted-foreground">{t("Select the Mill paddy silo to issue from. One issue makes one Mill Batch.")}</div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {millSilos.map((silo) => <StorageActivityCard key={silo.id} id={String(silo.id)} name={silo.name} type="Mill Paddy Silo" quantity={Number(silo.quantity || 0)} capacity={silo.capacity} isSelected={String(selectedSourceId) === String(silo.id)} onClick={() => { setSelectedSourceId(String(silo.id)); setIssueQuantity(String(Number(silo.quantity || 0) || "")); }} activity={silo.activity_status ?? undefined} inventory={[]} viewMode="graphics" siloGraphicType="paddy_silo" />)}
          </div></Card>
          {selectedSource ? (
            <Card className="space-y-4 p-4">
              <div className="font-semibold">{t("Batches in")}{' '}{selectedSource.name}</div>
              {sourceEntries.length ? (
                <ul className="space-y-2">
                  {sourceEntries.map((entry) => (
                    <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border p-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{entry.sourceLabel || t("Batch")}</div>
                        <div className="text-sm text-muted-foreground">{entry.variety || "—"} • {sentenceCaseProcess(entry.processStage)}{entry.processDone ? ` • ${entry.processDone}` : ""}</div>
                      </div>
                      <div className="shrink-0 font-medium">{Number(Number(entry.quantity).toFixed(3))} {t("ton")}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm text-muted-foreground">{t("No batches are recorded in this silo.")}</div>
              )}
              <div className="max-w-sm space-y-2">
                <Label htmlFor="mill-issue-quantity">{t("Quantity to issue (ton)")}</Label>
                <QuickFillChips value={issueQuantity} onChange={(next) => setIssueQuantity(String(next))} max={sourceQuantity} fills={[{ label: t("Whole silo"), value: sourceQuantity }]} />
                <Input id="mill-issue-quantity" type="number" inputMode="decimal" min={0} step="any" value={issueQuantity} onChange={(event) => setIssueQuantity(event.target.value)} />
                <p className="text-xs text-muted-foreground">{t("Taken from the oldest batch first. Everything issued together becomes one Mill Batch.")}</p>
              </div>
              <Button onClick={() => issueToMill.mutate()} disabled={issueToMill.isPending || !(issueQty > 0) || issueQty > sourceQuantity + 0.0001}>{t("ISSUE TO MILL")}</Button>
            </Card>
          ) : null}
        </TabsContent>
        <TabsContent value="going" className="space-y-4"><div className="text-lg font-semibold">{t("GOING TO MILL")}</div>{goingToMill.length ? goingToMill.map((transfer) => transferCard(transfer, true)) : <div className="text-sm text-muted-foreground">{t("No batches going to the Mill.")}</div>}</TabsContent>
        <TabsContent value="transferred" className="space-y-4"><div className="text-lg font-semibold">{t("TRANSFERRED BATCHES")}</div>{transferredBatches.length ? transferredBatches.map((transfer) => transferCard(transfer, false)) : <div className="text-sm text-muted-foreground">{t("No transferred batches.")}</div>}</TabsContent>
      </Tabs>
      <MillAnalysisDialog open={Boolean(analysisTransfer)} onOpenChange={(open) => { if (!open) setAnalysisTransfer(null); }} transfer={analysisTransfer} isSaving={savingAnalysis} onSave={saveAnalysis} />
      {mismatch.dialog}
    </div>
  );
}

/** Where the rice of one Mill Batch is stored when it comes out of the mill: one place or several. */
function StoreRice({
  transfer,
  places,
  busy,
  onStore,
}: {
  transfer: MillTransfer;
  places: Place[];
  busy: boolean;
  onStore: (rows: StoreDestination[]) => unknown;
}) {
  const { t } = useLanguage();
  const issued = Number(transfer.quantity || 0);
  const [rows, setRows] = useState<StoreRow[]>([{ placeId: "", quantity: String(issued) }]);
  const plan = storePlan(rows, issued);
  const picked = rows.map((row) => row.placeId).filter(Boolean);
  const setRow = (index: number, next: Partial<StoreRow>) =>
    setRows((current) => current.map((row, at) => (at === index ? { ...row, ...next } : row)));

  return (
    <div className="mt-4 space-y-3 rounded-md border border-border p-3">
      <div className="font-semibold">{t("Store the rice in")}</div>
      {places.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("No place is allowed from the Mill. Choose them in Settings — Allowed destinations — From Mill.")}
        </p>
      ) : null}
      {rows.map((row, index) => {
        const options = places.filter((place) => place.id === row.placeId || !picked.includes(String(place.id)));
        return (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-end gap-2">
            <div className="min-w-0 space-y-1">
              <Label htmlFor={`mill-place-${transfer.id}-${index}`}>{t("Place")} {rows.length > 1 ? index + 1 : ""}</Label>
              <Select value={row.placeId} onValueChange={(value) => setRow(index, { placeId: value })}>
                <SelectTrigger id={`mill-place-${transfer.id}-${index}`}>
                  <SelectValue placeholder={t("Choose a place")} />
                </SelectTrigger>
                <SelectContent>
                  {options.map((place) => (
                    <SelectItem key={place.id} value={String(place.id)}>
                      {place.name} ({t(PLACE_KIND_LABELS[place.type] ?? place.type)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`mill-rice-${transfer.id}-${index}`}>{t("Rice (ton)")}</Label>
              <Input
                id={`mill-rice-${transfer.id}-${index}`}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={row.quantity}
                onChange={(event) => setRow(index, { quantity: event.target.value })}
              />
            </div>
            {rows.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("Remove this place")}
                onClick={() => setRows((current) => current.filter((_, at) => at !== index))}
              >
                <X aria-hidden className="size-4" />
              </Button>
            ) : (
              <span />
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={picked.length >= places.length}
          onClick={() => setRows((current) => [...current, { placeId: "", quantity: "" }])}
        >
          <Plus aria-hidden className="size-4" />
          {t("Add another place")}
        </Button>
        <div className="text-sm text-muted-foreground">
          {t("Rice to store")}: {plan.stored} {t("ton")} · {t("went into the mill")}: {issued} {t("ton")}
        </div>
      </div>
      {plan.error && picked.length > 0 ? <p className="text-sm text-destructive">{t(plan.error)}</p> : null}
      <ActiveTransferAdjustments
        workflow="mill"
        workflowId={transfer.id}
        sourceTypes={[MILL_SOURCE]}
        destinations={plan.destinations.map((row) => ({
          id: row.place_id,
          name: places.find((place) => String(place.id) === row.place_id)?.name ?? "—",
          quantity: row.quantity,
        }))}
      />
      <Button
        onClick={async () => {
          try {
            await flushTransferAdjustments();
          } catch (error: any) {
            toast.error(t(error?.message || "Could not save the deductions and additions"));
            return;
          }
          onStore(plan.destinations);
        }}
        disabled={busy || plan.error !== null}
      >
        {t("STORE RICE")}
      </Button>
    </div>
  );
}
