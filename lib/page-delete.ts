export function pageDeleteReasons(input: {
  status: string;
  homepage: boolean;
  hasAlias: boolean;
  updatedAt?: string | number | Date | null;
  retentionDays: number;
  now?: number;
}) {
  const reasons: string[] = [];
  if (input.hasAlias) reasons.push("This page has an alias. Remove the alias before deleting it.");
  if (input.homepage) reasons.push("This page is the homepage. The homepage cannot be deleted.");
  const days = input.retentionDays;
  if (days > 0 && input.updatedAt) {
    const updated = new Date(input.updatedAt).getTime();
    const ageMs = (input.now ?? Date.now()) - updated;
    if (Number.isFinite(updated) && ageMs < days * 24 * 60 * 60 * 1000) {
      reasons.push(`The retention period has not passed. This page can be deleted ${days} days after its last update.`);
    }
  }
  return reasons;
}
