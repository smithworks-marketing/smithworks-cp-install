type ItemKind = "core" | "theme" | "module" | "extension";

const KIND_RANK: Record<ItemKind, number> = { core: 0, theme: 1, module: 2, extension: 3 };
const IMPORTANCE_SORT: Record<string, number> = { Critical: 0, Recommended: 1, Optional: 2, "—": 3 };

export type StatusSort = "default" | "name" | "kind" | "installed" | "available" | "importance";

export function statusFeaturesReady(installed: string) {
  return /^\d+\.\d+\.\d+$/.test(installed) && compareVersions(installed, "0.2.4") >= 0;
}

type StatusSortRow = { kind: ItemKind; name: string; installed: string; available: string; importance: string };

export function sortStatusRows<T extends StatusSortRow>(rows: T[], sort: StatusSort, direction: "asc" | "desc") {
  const factor = direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    if (sort === "default") {
      const update = Number(right.available !== "Current") - Number(left.available !== "Current");
      if (update) return update;
      return KIND_RANK[left.kind] - KIND_RANK[right.kind] || left.name.localeCompare(right.name, "en", { sensitivity: "base" });
    }
    const compared = compareStatusColumn(left, right, sort);
    return compared * factor || left.name.localeCompare(right.name, "en", { sensitivity: "base" });
  });
}

function compareVersions(left: string, right: string) {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function compareStatusColumn(left: StatusSortRow, right: StatusSortRow, sort: Exclude<StatusSort, "default">) {
  if (sort === "name") return left.name.localeCompare(right.name, "en", { sensitivity: "base" });
  if (sort === "kind") return KIND_RANK[left.kind] - KIND_RANK[right.kind];
  if (sort === "installed") return compareVersions(left.installed, right.installed);
  if (sort === "importance") return (IMPORTANCE_SORT[left.importance] ?? 4) - (IMPORTANCE_SORT[right.importance] ?? 4);
  return compareAvailable(left.available, right.available);
}

function compareAvailable(left: string, right: string) {
  const version = /^\d+\.\d+\.\d+$/;
  if (version.test(left) && version.test(right)) return compareVersions(left, right);
  if (version.test(left)) return -1;
  if (version.test(right)) return 1;
  return left.localeCompare(right, "en", { sensitivity: "base" });
}
