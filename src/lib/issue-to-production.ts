// Which kinds of container Issue to Production may load paddy into. The mill picks them in
// Settings; with nothing picked, or nothing saved yet, it is paddy silos as before.

export const ISSUE_TO_PRODUCTION_KINDS = [
  { key: "paddy_silo", title: "Paddy silos" },
  { key: "mill_paddy_silo", title: "Mill paddy silos" },
  { key: "godown_silos", title: "Godown silos" },
] as const;

export type IssueToProductionKind = (typeof ISSUE_TO_PRODUCTION_KINDS)[number]["key"];

export function resolveIssueToProductionKinds(saved: readonly unknown[] | null | undefined): IssueToProductionKind[] {
  const picked = ISSUE_TO_PRODUCTION_KINDS.map((kind) => kind.key).filter((key) =>
    (saved ?? []).includes(key),
  );
  return picked.length > 0 ? picked : ["paddy_silo"];
}

/** Turns one kind on or off; the last kind left on stays on. */
export function setIssueToProductionKind(
  current: readonly IssueToProductionKind[],
  kind: IssueToProductionKind,
  on: boolean,
): IssueToProductionKind[] {
  const next = ISSUE_TO_PRODUCTION_KINDS.map((entry) => entry.key).filter((key) =>
    key === kind ? on : current.includes(key),
  );
  return next.length > 0 ? next : [...current];
}
