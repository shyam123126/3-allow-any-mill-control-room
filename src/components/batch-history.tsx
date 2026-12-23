import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fmtDateTime, formatDurationHHMMSS, ton, sentenceCaseProcess } from "@/lib/format";
import { STEP_EQUIPMENT, doneRuns, minutesText, planText, processPlan, routeReview, stepTimeText } from "@/lib/processes";
import { useProcesses } from "@/lib/use-processes";

type HistoryRun = {
  run_number: number | null;
  process_done: "dry" | "boil" | "steam";
  started_at: string | null;
  ended_at: string | null;
  seconds: number;
};

type HistoryAnalysis = {
  id: string;
  stage: string | null;
  broken: number | null;
  rice: number | null;
  discolour_grain: number | null;
  moisture: number | null;
  created_at: string | null;
};

type HistoryStage = {
  stage_id: string;
  kind: "dry" | "cook";
  label: string;
  depth: number;
  process: string | null;
  variety: string | null;
  quantity: number | null;
  started_at: string | null;
  runs: HistoryRun[];
  analyses: HistoryAnalysis[];
  adjustments?: HistoryAdjustment[];
};

type HistoryAdjustment = {
  id: string;
  direction: "deduct" | "add";
  reason: string;
  quantity: number;
  base_quantity: number | null;
  received_quantity: number | null;
  source: string | null;
  destination: string | null;
};

const RUN_LABELS: Record<HistoryRun["process_done"], string> = {
  dry: "Dry",
  boil: "Boil",
  steam: "Steam",
};

function analysisStageLabel(stage: string | null, kind: HistoryStage["kind"], stageLabel = "") {
  // A stage done in a boiler is labelled "Boiling Batch N" by the database.
  const step = kind === "dry" ? "Drying" : stageLabel.startsWith("Boiling") ? "Boiling" : "Cooking";
  if (stage === "before") return `Before ${step}`;
  if (stage === "during") return `During ${step}`;
  if (stage === "after") return `After ${step}`;
  return stage ? sentenceCaseProcess(stage) : "—";
}

function stageTotals(stage: HistoryStage) {
  const totals = new Map<HistoryRun["process_done"], number>();
  stage.runs.forEach((run) => {
    totals.set(run.process_done, (totals.get(run.process_done) ?? 0) + Number(run.seconds || 0));
  });
  return Array.from(totals.entries())
    .map(([name, seconds]) => `${RUN_LABELS[name]} ${formatDurationHHMMSS(seconds)}`)
    .join(" • ");
}

/** The drying, boiling and steaming time a batch has had so far, as one line of text. */
export function BatchProcessDone({ batchId }: { batchId: string | null | undefined }) {
  const { data: totals } = useQuery({
    queryKey: ["batch-history-totals", batchId],
    enabled: Boolean(batchId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("batch_process_summary", {
        p_batch_ids: [batchId as string],
      });
      if (error) throw error;
      return data?.[0] ?? null;
    },
    refetchInterval: 15000,
  });
  const text = processDoneText({
    dry: Number(totals?.dry_seconds || 0),
    boil: Number(totals?.boil_seconds || 0),
    steam: Number(totals?.steam_seconds || 0),
  });
  return <>{text || "—"}</>;
}

/** "Dry 00:45:00 • Boil 00:10:00": only the steps that actually ran; empty when none did. */
export function processDoneText(seconds: { dry: number; boil: number; steam: number }) {
  return (["dry", "boil", "steam"] as const)
    .filter((name) => seconds[name] > 0)
    .map((name) => `${RUN_LABELS[name]} ${formatDurationHHMMSS(seconds[name])}`)
    .join(" • ");
}

/**
 * Everything a batch has been through before now: each earlier drying and cooking stage
 * with its runs, times and analysis. Works for a plant batch, a dried batch, a cooking
 * batch or a cooker load, however many times the paddy has been dried and cooked.
 */
export function BatchHistory({
  batchId,
  includeCurrent = false,
  showTotals = true,
  title,
  className = "",
}: {
  batchId: string | null | undefined;
  /** Also list the stage the batch itself belongs to, for stock that has left that stage. */
  includeCurrent?: boolean;
  showTotals?: boolean;
  title?: string;
  className?: string;
}) {
  useProcesses();
  const { data: stages = [] } = useQuery({
    queryKey: ["batch-history", batchId],
    enabled: Boolean(batchId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("batch_history", { p_batch_id: batchId as string });
      if (error) throw error;
      return (Array.isArray(data) ? data : []) as unknown as HistoryStage[];
    },
    refetchInterval: 15000,
  });
  const { data: totals } = useQuery({
    queryKey: ["batch-history-totals", batchId],
    enabled: Boolean(batchId) && showTotals,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("batch_process_summary", {
        p_batch_ids: [batchId as string],
      });
      if (error) throw error;
      return data?.[0] ?? null;
    },
    refetchInterval: 15000,
  });

  const shown = stages.filter((stage) => includeCurrent || stage.depth > 0);
  const totalSeconds =
    Number(totals?.dry_seconds || 0) + Number(totals?.boil_seconds || 0) + Number(totals?.steam_seconds || 0);
  // Planned versus done, only for a process the mill gave a planned route.
  const plan = processPlan(stages.find((stage) => stage.process)?.process);
  const route = plan.route;
  const progress = route.length > 0 ? routeReview(plan, doneRuns(stages)) : [];
  if (shown.length === 0 && !(showTotals && totalSeconds > 0) && progress.length === 0) return null;

  return (
    <div className={`rounded-md border border-slate-200 bg-white/80 p-2 text-[11px] ${className}`}>
      <div className="font-semibold uppercase tracking-wide text-slate-700">
        {title ?? (includeCurrent ? "Batch History" : "Earlier Stages")}
      </div>
      {showTotals && totals && totalSeconds > 0 && (
        <div className="mt-1">
          <span className="text-muted-foreground">Process done so far:</span>{" "}
          Dry {formatDurationHHMMSS(Number(totals.dry_seconds || 0))} • Boil{" "}
          {formatDurationHHMMSS(Number(totals.boil_seconds || 0))} • Steam{" "}
          {formatDurationHHMMSS(Number(totals.steam_seconds || 0))}
        </div>
      )}
      {route.length > 0 && (
        <div className="mt-1">
          <div>
            <span className="text-muted-foreground">Planned route:</span>{" "}
            {planText(plan)}
            {plan.firstDryOptional && route[0] !== "dry" && (
              <span className="text-muted-foreground"> · a drying first is optional</span>
            )}
          </div>
          <div>
            <span className="text-muted-foreground">Done so far:</span>{" "}
            {progress.length === 0
              ? "Nothing yet"
              : progress.map((item, index) => (
                  <span key={index}>
                    {index > 0 ? " → " : ""}
                    {STEP_EQUIPMENT[item.step]}
                    {item.firstDry && <span className="text-muted-foreground"> (optional first drying)</span>}
                    {item.extra && <span className="font-semibold text-amber-700"> (not in plan)</span>}
                    {item.offTime && item.planned && (
                      <span className="font-semibold text-amber-700">
                        {" "}
                        ({minutesText(item.seconds / 60)}, plan {stepTimeText(item.planned)})
                      </span>
                    )}
                  </span>
                ))}
          </div>
        </div>
      )}
      {shown.length === 0 ? (
        <div className="mt-1 text-muted-foreground">No earlier drying or cooking recorded.</div>
      ) : (
        <div className="mt-2 space-y-2">
          {shown.map((stage) => (
            <div key={stage.stage_id} className="rounded border border-slate-200 bg-slate-50 p-2">
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <span className="font-semibold">{stage.label}</span>
                <span className="text-muted-foreground">{stageTotals(stage) || "Not run yet"}</span>
              </div>
              <div className="text-muted-foreground">
                {sentenceCaseProcess(stage.process) || "—"} · {stage.variety || "—"}
                {stage.quantity != null ? ` · ${ton(stage.quantity)}` : ""}
              </div>
              {stage.runs.map((run, index) => (
                <div key={`${stage.stage_id}-run-${index}`}>
                  {RUN_LABELS[run.process_done]} {run.run_number ?? index + 1}:{" "}
                  {run.started_at ? fmtDateTime(run.started_at) : "—"} →{" "}
                  {run.ended_at ? fmtDateTime(run.ended_at) : "running"} (
                  {formatDurationHHMMSS(Number(run.seconds || 0))})
                </div>
              ))}
              {(stage.adjustments ?? []).length > 0 && (
                <div className="mt-1 border-t border-slate-200 pt-1" data-testid="history-adjustments">
                  {(stage.adjustments ?? []).map((item) => (
                    <div key={item.id}>
                      <span className="font-medium">{item.direction === "add" ? "Addition" : "Deduction"}:</span>{" "}
                      {item.direction === "add" ? "+" : "−"}
                      {ton(item.quantity)} · {item.reason}
                      {item.source || item.destination ? ` · ${item.source ?? "—"} → ${item.destination ?? "—"}` : ""}
                    </div>
                  ))}
                </div>
              )}
              {stage.analyses.length > 0 && (
                <div className="mt-1 border-t border-slate-200 pt-1">
                  {stage.analyses.map((record) => (
                    <div key={record.id}>
                      <span className="font-medium">{analysisStageLabel(record.stage, stage.kind, stage.label)}:</span>{" "}
                      Broken {record.broken ?? "—"}% · Rice {record.rice ?? "—"}% · Discolour{" "}
                      {record.discolour_grain ?? "—"}% · Moisture {record.moisture ?? "—"}%
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
