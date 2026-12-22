// Selling rice out of storage. Rice can be sold from any silo it is kept in; which silos
// Sales offers is picked in Settings (`place-picks.ts`). A lot is "finished" once it has been polished and stays so
// when it moves between silos; whether "unpolished" rice may be sold is a Settings switch.

import type { InventoryEntry } from "./inventory";

/** The kinds of container a sales load can be taken from; Settings picks which are offered. */
export const SELLABLE_PLACE_KINDS = [
  "paddy_silo",
  "mill_paddy_silo",
  "godown_silos",
  "rice_silo",
  "final_rice_silo",
] as const;

/** The lots in a container that may be sold, oldest first as given. */
export function sellableRiceLots(
  entries: readonly InventoryEntry[],
  allowUnpolished: boolean,
): InventoryEntry[] {
  return entries.filter(
    (entry) =>
      Number(entry.quantity || 0) > 0.0001 &&
      (entry.riceStage === "finished" || (allowUnpolished && entry.riceStage === "unpolished")),
  );
}

/** The name a lot is listed and filtered under in Sales. */
export function saleLotLabel(entry: InventoryEntry): string {
  const label = String(entry.sourceLabel || "").trim();
  if (label && !["Polishing batch", "Production run", "Drying batch"].includes(label)) return label;
  const lot = String(entry.lotNumber || "").trim();
  return lot && lot !== "—" ? lot : "—";
}

export type SaleLot = {
  quantity: number;
  batch_name: string | null;
  variety: string | null;
  process: string | null;
  rice_stage: "finished" | "unpolished";
  destination_id: string | null;
};

const textOrNull = (value: unknown) => {
  const text = String(value ?? "").trim();
  return text && text !== "—" ? text : null;
};

/** Takes `quantity` from the lots in the order given; null when they do not hold that much. */
export function allocateSaleLots(
  entries: readonly InventoryEntry[],
  quantity: number,
): SaleLot[] | null {
  let remaining = Number(quantity || 0);
  if (!(remaining > 0)) return null;
  const lots: SaleLot[] = [];
  for (const entry of entries) {
    if (remaining <= 0.0001) break;
    if (entry.riceStage !== "finished" && entry.riceStage !== "unpolished") continue;
    const take = Number(Math.min(remaining, Number(entry.quantity || 0)).toFixed(3));
    if (take <= 0) continue;
    lots.push({
      quantity: take,
      batch_name: textOrNull(saleLotLabel(entry)),
      variety: textOrNull(entry.variety),
      process: textOrNull(entry.processStage),
      rice_stage: entry.riceStage,
      destination_id: entry.destinationId ?? null,
    });
    remaining = Number((remaining - take).toFixed(3));
  }
  return remaining > 0.0001 ? null : lots;
}
