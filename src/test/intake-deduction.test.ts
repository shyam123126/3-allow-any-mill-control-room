import { describe, expect, it } from "vitest";
import { parseRate, pendingUnloadPrefill, unloadAmount } from "@/lib/intake-deduction";
import { kgToQtl, kgToTon, tonToKg, tonToQtl } from "@/lib/format";

describe("pending unload deduction prefill", () => {
  it("takes 2% of a 10,000 kg net weight as 200 kg", () => {
    const result = pendingUnloadPrefill({ grossTon: 10, tareTon: 0, deductionTon: 0, deductionPct: 2 });
    expect(result.deductionKg).toBe(200);
    expect(result.deductionPct).toBe(2);
  });

  it("applies the percentage after tare is removed", () => {
    const result = pendingUnloadPrefill({ grossTon: 10, tareTon: 1, deductionTon: 0, deductionPct: 2 });
    expect(result.tareKg).toBe(1000);
    expect(result.deductionKg).toBe(180);
  });

  it("converts a saved deduction to kg when no percentage was entered", () => {
    const result = pendingUnloadPrefill({ grossTon: 10, tareTon: 0, deductionTon: 0.05, deductionPct: null });
    expect(result.deductionKg).toBe(50);
    expect(result.deductionPct).toBe(0.5);
  });
});

describe("unload amount", () => {
  it("is the payable qtl times the rate per quintal", () => {
    expect(unloadAmount(kgToQtl(8820), "2200")).toBe(194040);
  });
  it("stays blank while no rate is entered", () => {
    expect(unloadAmount(2500, "")).toBeNull();
    expect(parseRate("")).toBeNull();
    expect(parseRate("0")).toBeNull();
  });
});

describe("weight units", () => {
  it("keeps 1 ton as 1,000 kg both ways", () => {
    expect(tonToKg(8.82)).toBe(8820);
    expect(kgToTon(8820)).toBe(8.82);
  });
  it("keeps 1 ton as 10 qtl and 100 kg as 1 qtl", () => {
    expect(tonToQtl(8.82)).toBe(88.2);
    expect(kgToQtl(8820)).toBe(88.2);
  });
});
