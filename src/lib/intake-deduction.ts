import { KG_PER_QTL, tonToKg } from "./format";

/**
 * Prefill values for the pending-unload form. Weights are stored in tons and
 * the form works in kg, as read off the weighbridge. The deduction is a
 * percentage of the net quantity (gross minus tare).
 */
export function pendingUnloadPrefill(input: {
  grossTon: number | null | undefined;
  tareTon: number | null | undefined;
  deductionTon: number | null | undefined;
  deductionPct: number | null | undefined;
}) {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const grossKg = tonToKg(input.grossTon);
  const tareKg = tonToKg(input.tareTon);
  const netKg = Math.max(0, grossKg - tareKg);
  const pct = Number(input.deductionPct ?? 0);
  if (pct > 0) {
    return { tareKg: round(tareKg), deductionKg: round((pct / 100) * netKg), deductionPct: pct };
  }
  const deductionKg = tonToKg(input.deductionTon);
  return {
    tareKg: round(tareKg),
    deductionKg: round(deductionKg),
    deductionPct: netKg > 0 ? Math.round((deductionKg / netKg) * 10000) / 100 : 0,
  };
}

/** The optional rate box: blank, zero or junk means no rate yet. */
export function parseRate(value: string | number | null | undefined): number | null {
  if (value == null || String(value).trim() === "") return null;
  const rate = Number(value);
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

/** Amount to pay = payable weight (kg) ÷ 100 × rate per quintal; null while the rate is blank. */
export function unloadAmount(
  payableKg: number | null | undefined,
  ratePerQtl: string | number | null | undefined,
): number | null {
  const rate = parseRate(ratePerQtl);
  if (rate == null) return null;
  return Math.round((Math.max(0, Number(payableKg ?? 0)) / KG_PER_QTL) * rate * 100) / 100;
}
