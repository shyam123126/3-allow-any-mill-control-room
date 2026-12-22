import { describe, expect, it } from "vitest";
import { isMillBatchName, millProcessParts, storePlan } from "@/lib/mill-batches";
import { allowedDestinations, resolveTransferRules } from "@/lib/transfer-rules";

const places = [
  { id: "r1", type: "rice_silo" },
  { id: "r2", type: "rice_silo" },
  { id: "g1", type: "godown" },
  { id: "p1", type: "paddy_silo" },
];

describe("Mill Batches", () => {
  it("knows stock named MB1, MB2 as a Mill Batch and nothing else", () => {
    expect(isMillBatchName("MB1")).toBe(true);
    expect(isMillBatchName(" MB12 ")).toBe(true);
    expect(isMillBatchName("MILL BATCH 1")).toBe(false);
    expect(isMillBatchName("Drying Batch 1")).toBe(false);
    expect(isMillBatchName("")).toBe(false);
  });

  it("names every process inside a batch that mixed several", () => {
    expect(millProcessParts("raw rice, steam rice")).toEqual(["raw rice", "steam rice"]);
    expect(millProcessParts("raw rice")).toEqual(["raw rice"]);
    expect(millProcessParts(null)).toEqual([]);
  });

  it("stores the rice of one batch in one place or in several", () => {
    expect(storePlan([{ placeId: "r1", quantity: "80" }], 100)).toEqual({
      destinations: [{ place_id: "r1", quantity: 80 }],
      stored: 80,
      error: null,
    });
    const split = storePlan(
      [
        { placeId: "r1", quantity: "40" },
        { placeId: "g1", quantity: "30" },
      ],
      100,
    );
    expect(split.error).toBeNull();
    expect(split.stored).toBe(70);
  });

  it("refuses a missing place, a missing quantity, a place picked twice and more rice than went in", () => {
    expect(storePlan([{ placeId: "", quantity: "10" }], 100).error).toBe("Choose where the rice is stored");
    expect(storePlan([{ placeId: "r1", quantity: "" }], 100).error).toBe("Enter a quantity for every place chosen");
    expect(
      storePlan(
        [
          { placeId: "r1", quantity: "10" },
          { placeId: "r1", quantity: "10" },
        ],
        100,
      ).error,
    ).toBe("Each place can be chosen once");
    expect(storePlan([{ placeId: "r1", quantity: "100.5" }], 100).error).toBe("This is more than went into the mill");
  });

  it("offers rice silos from the Mill until Settings chooses, then exactly what Settings allows", () => {
    expect(allowedDestinations(resolveTransferRules([]), "mill", places).map((place) => place.id)).toEqual(["r1", "r2"]);
    const chosen = resolveTransferRules([
      { source_type: "mill", destination_types: ["rice_silo", "godown"], excluded_ids: ["r2"] },
    ]);
    expect(allowedDestinations(chosen, "mill", places).map((place) => place.id)).toEqual(["r1", "g1"]);
  });
});
