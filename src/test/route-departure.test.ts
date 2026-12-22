import { describe, expect, it } from "vitest";
import { ROUTE_ALERT_BODY_MAX, routeAlertBody, routeBatchIds, withoutMuted } from "@/lib/route-departure";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("turning off route warnings for a batch", () => {
  it("leaves a batch out of the route check once its warnings were turned off", () => {
    const sources = [
      { batchId: A, process: "boiled" },
      { batchId: B, process: "boiled" },
    ];
    expect(withoutMuted(sources, [A])).toEqual([{ batchId: B, process: "boiled" }]);
    expect(withoutMuted(sources, [])).toEqual(sources);
  });

  it("remembers only real batch ids, each once", () => {
    expect(routeBatchIds([{ batchId: A }, { batchId: A }, { batchId: null }, { batchId: "silo-3" }])).toEqual([A]);
  });
});

describe("the Owner's alert when route warnings are turned off", () => {
  const notice = "The planned route for Boiled goes to the Dryer next, not the Boiler.";

  it("names who did it, the machine and the warning", () => {
    const body = routeAlertBody({ operator: "Ravi", next: "boil", notices: [notice], enabled: true });
    expect(body).toContain("Ravi sent a batch to the Boiler off its planned route");
    expect(body).toContain("turned off further route warnings");
  });

  it("is not sent when the Owner switched the alert off", () => {
    expect(routeAlertBody({ operator: "Ravi", next: "boil", notices: [notice], enabled: false })).toBeNull();
  });

  it("stays short enough for a phone", () => {
    const body = routeAlertBody({ operator: "Ravi", next: "dry", notices: [notice, notice + " x"], enabled: true });
    expect((body ?? "").length).toBeLessThanOrEqual(ROUTE_ALERT_BODY_MAX);
  });
});
