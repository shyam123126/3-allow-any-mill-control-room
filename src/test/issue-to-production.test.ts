import { describe, expect, it } from "vitest";
import { resolveIssueToProductionKinds, setIssueToProductionKind } from "@/lib/issue-to-production";

describe("where Issue to Production may load", () => {
  it("is paddy silos until Settings picks something else", () => {
    expect(resolveIssueToProductionKinds(null)).toEqual(["paddy_silo"]);
    expect(resolveIssueToProductionKinds([])).toEqual(["paddy_silo"]);
  });

  it("offers exactly the kinds picked in Settings", () => {
    expect(resolveIssueToProductionKinds(["godown_silos", "paddy_silo", "dryer"])).toEqual([
      "paddy_silo",
      "godown_silos",
    ]);
  });

  it("keeps the last kind on", () => {
    expect(setIssueToProductionKind(["paddy_silo"], "mill_paddy_silo", true)).toEqual(["paddy_silo", "mill_paddy_silo"]);
    expect(setIssueToProductionKind(["paddy_silo"], "paddy_silo", false)).toEqual(["paddy_silo"]);
  });
});
