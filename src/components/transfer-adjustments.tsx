import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/lib/language";
import {
  adjustmentPayload,
  adjustmentsError,
  percentOfSent,
  quantityOfSent,
  reasonsFor,
  receivedQuantity,
  withReceivedQuantity,
  type AdjustmentDirection,
  type AdjustmentEntry,
} from "@/lib/transfer-adjustments";
import { useAdjustmentReasons } from "@/lib/use-adjustment-reasons";
import { registerAdjustmentSave } from "@/lib/transfer-adjustment-saves";

export type AdjustmentDestination = { id: string; name: string; quantity: number };
export type AdjustmentWorkflow =
  | "issue_to_production"
  | "issue_to_dryer"
  | "issue_to_cooker"
  | "dryer_unload"
  | "cooker_unload"
  | "mill"
  | "storage_transfer";

let nextKey = 0;
const newKey = () => `adjustment-${++nextKey}`;
const show = (value: number) => (value > 0 ? String(Number(value.toFixed(3))) : "");

/** A number box that keeps what is being typed and shows the worked-out value otherwise. */
function NumberBox({
  id,
  value,
  onCommit,
  disabled,
  label,
}: {
  id: string;
  value: number;
  onCommit: (next: number) => void;
  disabled?: boolean;
  label: string;
}) {
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <Input
      id={id}
      aria-label={label}
      type="number"
      inputMode="decimal"
      min={0}
      step="any"
      disabled={disabled}
      className="h-9"
      value={typing ?? show(value)}
      onFocus={() => setTyping(show(value))}
      onChange={(event) => {
        setTyping(event.target.value);
        onCommit(Math.max(0, Number(event.target.value) || 0));
      }}
      onBlur={() => setTyping(null)}
    />
  );
}

/**
 * The deductions and additions of a transfer, entered separately for each destination, as
 * a percentage or a quantity (each fills the other). What arrives can also be typed
 * directly; the difference is then recorded as one more deduction or addition.
 */
export function TransferAdjustmentsEditor({
  sourceTypes,
  destinations,
  entries,
  onChange,
  disabled,
}: {
  /** The kinds of place being emptied; they decide which reasons are offered. */
  sourceTypes: string[];
  destinations: AdjustmentDestination[];
  entries: AdjustmentEntry[];
  onChange: (next: AdjustmentEntry[]) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  const reasons = reasonsFor(useAdjustmentReasons(), sourceTypes);
  const [arriving, setArriving] = useState<Record<string, string>>({});

  const update = (key: string, next: Partial<AdjustmentEntry>) =>
    onChange(entries.map((entry) => (entry.key === key ? { ...entry, ...next } : entry)));
  const add = (destinationId: string, direction: AdjustmentDirection) =>
    onChange([
      ...entries,
      { key: newKey(), destinationId, direction, reason: reasons[direction][0] ?? "Other", quantity: 0 },
    ]);

  if (destinations.length === 0) return null;
  return (
    <div className="space-y-3 rounded-md border border-border bg-background p-3 text-sm" data-testid="transfer-adjustments">
      <div className="font-semibold">{t("Deductions and additions")}</div>
      {destinations.map((destination) => {
        const mine = entries.filter((entry) => entry.destinationId === destination.id);
        const received = receivedQuantity(destination.quantity, entries, destination.id);
        const error = adjustmentsError(destination.quantity, entries, destination.id);
        const arrivesId = `arrives-${destination.id}`;
        return (
          <div key={destination.id} className="space-y-2 rounded-md border border-border p-3" data-testid={`adjust-${destination.id}`}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
              <div className="min-w-0 truncate font-medium">{destination.name}</div>
              <div className="shrink-0 text-muted-foreground">
                {t("Sent")}: {Number(destination.quantity.toFixed(3))} {t("qtl")}
              </div>
            </div>
            {mine.map((entry) => {
              const options = reasons[entry.direction].includes(entry.reason)
                ? reasons[entry.direction]
                : [entry.reason, ...reasons[entry.direction]].filter(Boolean);
              const name = entry.direction === "add" ? t("Addition") : t("Deduction");
              return (
                <div key={entry.key} className="grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_auto] items-end gap-2">
                  <div className="min-w-0 space-y-1">
                    <Label htmlFor={`${entry.key}-reason`} className="text-xs">
                      {entry.direction === "add" ? "+ " : "− "}
                      {name}
                    </Label>
                    <Select value={entry.reason} disabled={disabled} onValueChange={(value) => update(entry.key, { reason: value })}>
                      <SelectTrigger id={`${entry.key}-reason`} className="h-9">
                        <SelectValue placeholder={t("Reason")} />
                      </SelectTrigger>
                      <SelectContent>
                        {options.map((reason) => (
                          <SelectItem key={reason} value={reason}>
                            {reason}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${entry.key}-percent`} className="text-xs">%</Label>
                    <NumberBox
                      id={`${entry.key}-percent`}
                      label={`${name} %`}
                      disabled={disabled}
                      value={percentOfSent(entry.quantity, destination.quantity)}
                      onCommit={(percent) => update(entry.key, { quantity: quantityOfSent(percent, destination.quantity) })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${entry.key}-qtl`} className="text-xs">{t("qtl")}</Label>
                    <NumberBox
                      id={`${entry.key}-qtl`}
                      label={`${name} ${t("qtl")}`}
                      disabled={disabled}
                      value={entry.quantity}
                      onCommit={(quantity) => update(entry.key, { quantity })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    disabled={disabled}
                    aria-label={t("Remove")}
                    onClick={() => onChange(entries.filter((item) => item.key !== entry.key))}
                  >
                    <X aria-hidden className="size-4" />
                  </Button>
                </div>
              );
            })}
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => add(destination.id, "deduct")}>
                  <Minus aria-hidden className="size-4" />
                  {t("Deduction")}
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => add(destination.id, "add")}>
                  <Plus aria-hidden className="size-4" />
                  {t("Addition")}
                </Button>
              </div>
              <div className="grid grid-cols-[auto_6.5rem] items-center gap-2">
                <Label htmlFor={arrivesId}>{t("Arrives (qtl)")}</Label>
                <Input
                  id={arrivesId}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  disabled={disabled}
                  className="h-9"
                  value={arriving[destination.id] ?? String(received)}
                  onFocus={() => setArriving((current) => ({ ...current, [destination.id]: String(received) }))}
                  onChange={(event) => setArriving((current) => ({ ...current, [destination.id]: event.target.value }))}
                  onBlur={(event) => {
                    const typed = event.target.value;
                    setArriving(({ [destination.id]: _done, ...rest }) => rest);
                    if (typed.trim() === "") return;
                    onChange(
                      withReceivedQuantity(entries, destination.id, destination.quantity, Number(typed) || 0, reasons, newKey),
                    );
                  }}
                />
              </div>
            </div>
            {error ? <p className="text-destructive">{t(error)}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

type SavedRow = {
  id: string;
  destination_place_id: string;
  direction: string;
  reason: string;
  quantity: number;
  status: string;
  base_quantity: number | null;
  received_quantity: number | null;
};

const savedKey = (workflow: string, workflowId: string) => ["transfer-adjustments", workflow, workflowId] as const;

/** The deductions and additions recorded on a finished transfer. */
export function AdjustmentLines({
  rows,
  placeName,
}: {
  rows: Array<{
    id: string;
    direction: string;
    reason: string;
    quantity: number;
    base_quantity?: number | null;
    received_quantity?: number | null;
    destination?: string | null;
  }>;
  placeName?: (row: any) => string | null | undefined;
}) {
  const { t } = useLanguage();
  if (rows.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm" data-testid="adjustment-lines">
      {rows.map((row) => {
        const place = placeName?.(row) ?? row.destination;
        return (
          <li key={row.id}>
            <span className="font-medium">
              {row.direction === "add" ? "+" : "−"} {Number(row.quantity)} {t("qtl")}
            </span>{" "}
            · {row.reason}
            {place ? ` · ${place}` : ""}
            {row.base_quantity != null && row.received_quantity != null ? (
              <span className="text-muted-foreground">
                {" "}
                ({t("sent")} {Number(row.base_quantity)} → {t("arrived")} {Number(row.received_quantity)} {t("qtl")})
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Deductions and additions on an active batch. What is typed is saved a moment later and
 * stays with the batch until its transfer is completed, when each destination receives
 * what is left. On a finished transfer it lists what was recorded.
 */
export function ActiveTransferAdjustments({
  workflow,
  workflowId,
  sourceTypes,
  destinations,
  done = false,
}: {
  workflow: AdjustmentWorkflow;
  workflowId: string | null | undefined;
  sourceTypes: string[];
  destinations: AdjustmentDestination[];
  done?: boolean;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const id = workflowId ? String(workflowId) : "";
  const { data: saved } = useQuery({
    queryKey: savedKey(workflow, id),
    enabled: Boolean(id),
    queryFn: async (): Promise<SavedRow[]> => {
      const { data, error } = await supabase
        .from("transfer_adjustments")
        .select("id, destination_place_id, direction, reason, quantity, status, base_quantity, received_quantity")
        .eq("workflow_type", workflow)
        .eq("workflow_id", id)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as SavedRow[];
    },
  });

  const [entries, setEntries] = useState<AdjustmentEntry[] | null>(null);
  const latest = useRef<AdjustmentEntry[]>([]);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentBy = useRef<Record<string, number>>({});
  sentBy.current = Object.fromEntries(destinations.map((destination) => [destination.id, destination.quantity]));

  // Start from what was saved for this batch, once, unless the operator already typed.
  useEffect(() => {
    if (done || entries !== null || !saved) return;
    const drafts = saved
      .filter((row) => row.status === "draft")
      .map((row) => ({
        key: newKey(),
        destinationId: String(row.destination_place_id),
        direction: (row.direction === "add" ? "add" : "deduct") as AdjustmentDirection,
        reason: row.reason,
        quantity: Number(row.quantity) || 0,
      }));
    latest.current = drafts;
    setEntries(drafts);
  }, [done, entries, saved]);

  useEffect(() => {
    if (done || !id) return;
    const flush = async () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      if (!dirty.current) return;
      for (const [destinationId, sent] of Object.entries(sentBy.current)) {
        const error = adjustmentsError(sent, latest.current, destinationId);
        if (error) throw new Error(error);
      }
      dirty.current = false;
      const { error } = await supabase.rpc("save_transfer_adjustments", {
        p_workflow: workflow,
        p_workflow_id: id,
        p_rows: adjustmentPayload(latest.current),
      });
      if (error) {
        dirty.current = true;
        throw error;
      }
    };
    const unregister = registerAdjustmentSave(flush);
    return () => {
      unregister();
      void flush().catch(() => undefined);
    };
  }, [done, id, workflow]);

  // A finished transfer may have been completed elsewhere: read what was applied.
  useEffect(() => {
    if (done && id) void queryClient.invalidateQueries({ queryKey: savedKey(workflow, id) });
  }, [done, id, workflow, queryClient]);

  if (!id) return null;
  if (done) {
    const applied = (saved ?? []).filter((row) => row.status === "applied");
    if (applied.length === 0) return null;
    return (
      <div className="rounded-md border border-border bg-background p-3">
        <div className="mb-1 text-sm font-semibold">{t("Deductions and additions")}</div>
        <AdjustmentLines
          rows={applied}
          placeName={(row) => destinations.find((destination) => destination.id === String(row.destination_place_id))?.name}
        />
      </div>
    );
  }

  return (
    <TransferAdjustmentsEditor
      sourceTypes={sourceTypes}
      destinations={destinations}
      entries={entries ?? []}
      disabled={entries === null}
      onChange={(next) => {
        latest.current = next;
        dirty.current = true;
        setEntries(next);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          const pending = Array.from([latest.current]);
          void pending;
          void (async () => {
            try {
              for (const [destinationId, sent] of Object.entries(sentBy.current))
                if (adjustmentsError(sent, latest.current, destinationId)) return;
              dirty.current = false;
              const { error } = await supabase.rpc("save_transfer_adjustments", {
                p_workflow: workflow,
                p_workflow_id: id,
                p_rows: adjustmentPayload(latest.current),
              });
              if (error) dirty.current = true;
            } catch {
              dirty.current = true;
            }
          })();
        }, 700);
      }}
    />
  );
}
