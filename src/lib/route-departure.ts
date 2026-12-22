import type { ProcessStep } from "./processes";

/** The longest alert text a phone shows without cutting it off. */
export const ROUTE_ALERT_BODY_MAX = 180;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STEP_MACHINE: Record<ProcessStep, string> = { dry: "Dryer", boil: "Boiler", steam: "Cooker" };

export type RouteSourceLike = { batchId: string | null | undefined };

/** The batch ids that can be remembered: real ids only, each once. */
export function routeBatchIds(sources: RouteSourceLike[]): string[] {
  return [
    ...new Set(sources.map((source) => String(source.batchId ?? "")).filter((id) => UUID.test(id))),
  ];
}

/**
 * The batches still to be checked against their planned route: those whose route
 * warnings were turned off are left out, so they raise no notice again.
 */
export function withoutMuted<T extends RouteSourceLike>(sources: T[], mutedIds: string[]): T[] {
  const muted = new Set(mutedIds.map((id) => id.toLowerCase()));
  return sources.filter((source) => !muted.has(String(source.batchId ?? "").toLowerCase()));
}

/**
 * The Owner's alert when someone turns off route warnings for a batch, or null when
 * the Owner has switched that alert off in Settings.
 */
export function routeAlertBody(input: {
  operator: string;
  next: ProcessStep;
  notices: string[];
  enabled: boolean;
}): string | null {
  if (!input.enabled) return null;
  const head = `${input.operator || "Someone"} sent a batch to the ${STEP_MACHINE[input.next]} off its planned route and turned off further route warnings for it.`;
  const full = [head, ...input.notices].join(" ");
  if (full.length <= ROUTE_ALERT_BODY_MAX) return full;
  return head.length <= ROUTE_ALERT_BODY_MAX ? head : `${head.slice(0, ROUTE_ALERT_BODY_MAX - 1)}…`;
}
