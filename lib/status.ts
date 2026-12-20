import { createHash } from "node:crypto";
import { extensionFileOwned, extensionReleaseOwned } from "@/lib/extension-release";

export type ItemKind = "core" | "theme" | "module" | "extension";
export type ReleaseLevel = "patch" | "minor" | "major";
export type Importance = "optional" | "recommended" | "critical";
export type ReleaseChannel = "development" | "published";

export type InstalledItem = {
  id: string;
  kind: ItemKind;
  name: string;
  version: string;
};

export type ReleaseItem = {
  id: string;
  kind: ItemKind;
  version: string;
  after: string;
  needs: string[];
  summary: string;
  files: string[];
  documentation: string[];
  risks: string[];
  importance: Importance;
};

export type Release = {
  id: string;
  version: string;
  level: ReleaseLevel;
  storedLevel: ReleaseLevel;
  published: boolean;
  importance: Importance;
  build: boolean;
  migrations: string[];
  items: ReleaseItem[];
  runtime: { next: string };
  digests: Record<string, string>;
  texts: Record<string, string>;
};

export type AvailableExtension = {
  id: string;
  releaseId: string;
  name: string;
  version: string;
  summary: string;
  files: string[];
  documentation: string[];
  risks: string[];
  dependencies: string[];
  canApply: boolean;
  note: string;
};

export type PlannedUpdate = {
  releaseId: string;
  version: string;
  importance: Importance;
  summary: string;
  files: string[];
  documentation: string[];
  risks: string[];
  backupNote: string;
  levelNote: string;
  waitReason: string;
  canApply: boolean;
  state: "ready" | "waiting" | "held";
};

export type StatusRow = {
  id: string;
  kind: ItemKind;
  kindLabel: string;
  name: string;
  installed: string;
  available: string;
  importance: string;
  candidates: PlannedUpdate[];
  waiting: PlannedUpdate[];
  held: PlannedUpdate[];
  canRemove: boolean;
  removeNote: string;
  usageNote: string;
  reinstall: boolean;
  manual: StatusManualSection[];
  manualNote: string;
};

export type StatusManualSection = {
  id: string;
  title: string;
  parts: Array<{ kind: "p"; text: string } | { kind: "ul"; items: string[] } | { kind: "table"; table: { headers: [string, string]; rows: Array<[string, string]> } }>;
};

export type StatusNotice = {
  releaseId: string;
  name: string;
  importance: Importance;
  state: "ready" | "waiting" | "held";
};

const VERSION = /^\d+\.\d+\.\d+$/;
const RELEASE_ID = /^[a-z0-9._-]{1,64}$/;
const ITEM_ID = /^[a-z0-9-]{1,64}$/;
const LEVELS = new Set<ReleaseLevel>(["patch", "minor", "major"]);
const IMPORTANCE = new Set<Importance>(["optional", "recommended", "critical"]);
const KINDS = new Set<ItemKind>(["core", "theme", "module", "extension"]);
const WRITABLE = ["core/modules/", "themes/", "core/extensions/", "packages/", "migrations/"];

const KIND_LABEL: Record<ItemKind, string> = { core: "Core", theme: "Theme", module: "Module", extension: "Extension" };
const IMPORTANCE_LABEL: Record<Importance, string> = { optional: "Optional", recommended: "Recommended", critical: "Critical" };
const IMPORTANCE_RANK: Record<Importance, number> = { optional: 1, recommended: 2, critical: 3 };

export function offeredCoreVersions<T extends { canApply: boolean; version: string }>(candidates: T[]) {
  const offered = candidates.filter((item) => item.canApply);
  return offered.length ? offered : candidates;
}

export function coreInstallerReady(installed: string, available: string) {
  if (!VERSION.test(available)) return false;
  return compareVersions(available, installed) > 0;
}

export function compareVersions(left: string, right: string) {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

export function releaseChannel(input?: { baseUrl?: string; override?: string; hosts?: string[] }): ReleaseChannel {
  const override = input?.override ?? process.env.RELEASE_CHANNEL ?? "";
  if (override === "development" || override === "published") return override;
  const hosts = input?.hosts?.length ? input.hosts : ["cp.smithworks.marketing"];
  try {
    const host = new URL(input?.baseUrl ?? process.env.APP_BASE_URL ?? "").host;
    if (hosts.includes(host)) return "development";
  } catch {
    return "published";
  }
  return "published";
}

export function writableReleaseFile(file: string) {
  const normalized = file.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || normalized.split("/").includes("..")) return false;
  if (normalized === "install/manifest.json") return true;
  return WRITABLE.some((prefix) => normalized.startsWith(prefix));
}

export function itemKey(kind: ItemKind, id: string) {
  return `${kind}:${id}`;
}

function strings(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function parseRelease(value: unknown, published: boolean): Release | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const level = raw.level;
  const stored = raw.storedLevel ?? level;
  const importance = raw.importance;
  if (typeof raw.id !== "string" || !RELEASE_ID.test(raw.id)) return null;
  if (typeof raw.version !== "string" || !VERSION.test(raw.version)) return null;
  if (!LEVELS.has(level as ReleaseLevel) || !LEVELS.has(stored as ReleaseLevel)) return null;
  if (!IMPORTANCE.has(importance as Importance)) return null;
  if (!Array.isArray(raw.items) || !raw.items.length) return null;
  const items: ReleaseItem[] = [];
  for (const entry of raw.items) {
    if (!entry || typeof entry !== "object") return null;
    const item = entry as Record<string, unknown>;
    if (typeof item.id !== "string" || !ITEM_ID.test(item.id)) return null;
    if (!KINDS.has(item.kind as ItemKind)) return null;
    if (typeof item.version !== "string" || !VERSION.test(item.version)) return null;
    if (typeof item.after !== "string" || !VERSION.test(item.after)) return null;
    if (typeof item.summary !== "string" || !item.summary.trim()) return null;
    if (item.importance !== undefined && !IMPORTANCE.has(item.importance as Importance)) return null;
    const files = strings(item.files);
    if (!files.length || files.some((file) => file.includes("\0"))) return null;
    const needs = strings(item.needs);
    if (needs.some((version) => !VERSION.test(version))) return null;
    items.push({
      id: item.id,
      kind: item.kind as ItemKind,
      version: item.version,
      after: item.after,
      needs,
      summary: item.summary.trim(),
      importance: IMPORTANCE.has(item.importance as Importance) ? item.importance as Importance : importance as Importance,
      files,
      documentation: strings(item.documentation),
      risks: strings(item.risks),
    });
  }
  const migrations = strings(raw.migrations);
  if (migrations.some((file) => !writableReleaseFile(file) || !file.startsWith("migrations/"))) return null;
  const files = items.flatMap((item) => item.files);
  const build = raw.build === true || files.some((file) => !writableReleaseFile(file));
  const runtime = raw.runtime && typeof raw.runtime === "object" ? raw.runtime as { next?: unknown } : {};
  const next = typeof runtime.next === "string" ? runtime.next : "";
  const digests: Record<string, string> = {};
  if (raw.digests && typeof raw.digests === "object") {
    for (const [file, value] of Object.entries(raw.digests as Record<string, unknown>)) {
      if (typeof value === "string" && /^[a-f0-9]{64}$/.test(value) && !file.includes("\0") && !file.split("/").includes("..")) digests[file] = value;
    }
  }
  const texts: Record<string, string> = {};
  if (raw.texts && typeof raw.texts === "object") {
    for (const [file, value] of Object.entries(raw.texts as Record<string, unknown>)) {
      if (typeof value !== "string" || file.includes("\0") || file.split("/").includes("..") || file.startsWith("/")) continue;
      if (!digests[file] || fileDigest(value) !== digests[file]) continue;
      texts[file] = value;
    }
  }
  return {
    id: raw.id,
    version: raw.version,
    level: level as ReleaseLevel,
    storedLevel: stored as ReleaseLevel,
    published,
    importance: importance as Importance,
    build,
    migrations,
    items,
    runtime: { next },
    digests,
    texts,
  };
}

export function releaseItemFiles(release: Release, item: ReleaseItem) {
  const files = [...item.files];
  if (release.items.length !== 1) return files;
  for (const migration of release.migrations) {
    if (files.includes(migration)) continue;
    if (item.kind === "extension" && !extensionFileOwned(item.id, migration)) continue;
    files.push(migration);
  }
  return files;
}

function backupNote(item: ReleaseItem) {
  if (item.files.some((file) => file.startsWith("migrations/"))) return "This update changes the database. A backup of the database and these files is saved on this server first. Restoring that backup returns saved content to that moment.";
  return "A backup of these files is saved on this server first. Restoring it puts those files back and leaves the database as it is.";
}

function levelNote(release: Release, testing: boolean) {
  if (testing && release.storedLevel === "major" && release.level !== "major") return "Recorded as major. Offered as a " + release.level + " while testing.";
  if (testing && release.level === "major") return "Recorded as major. It is not offered while testing.";
  return "";
}

function waitReason(installed: string, item: ReleaseItem) {
  const unmet = item.needs.filter((version) => compareVersions(installed, version) < 0);
  if (unmet.length) return `This update waits until ${unmet.join(" and ")} ${unmet.length > 1 ? "are" : "is"} in place.`;
  if (compareVersions(installed, item.after) < 0) return `This update waits until ${item.after} is in place.`;
  return "This update waits.";
}

function visibleRelease(release: Release, channel: ReleaseChannel, testing: boolean) {
  if (!release.published) return channel === "development";
  if (testing && release.level === "major") return channel === "development";
  return true;
}

function heldRelease(release: Release, channel: ReleaseChannel, testing: boolean) {
  if (channel !== "development") return false;
  return !release.published || (testing && release.level === "major");
}

function planned(release: Release, item: ReleaseItem, installed: string, state: PlannedUpdate["state"], testing: boolean): PlannedUpdate {
  const canApply = state === "ready" && !release.build;
  return {
    releaseId: release.id,
    version: item.version,
    importance: item.importance || release.importance,
    summary: item.summary,
    files: releaseItemFiles(release, item),
    documentation: item.documentation,
    risks: item.risks,
    backupNote: canApply ? backupNote({ ...item, files: releaseItemFiles(release, item) }) : "",
    levelNote: levelNote(release, testing),
    waitReason: state === "waiting" ? waitReason(installed, item) : "",
    canApply,
    state,
  };
}

export function planStatus(installed: InstalledItem[], releases: Release[], input: { channel: ReleaseChannel; testing: boolean }): { rows: StatusRow[]; notices: StatusNotice[]; noticeText: string } {
  const rows = installed.map((item) => {
    const candidates: PlannedUpdate[] = [];
    const waiting: PlannedUpdate[] = [];
    const held: PlannedUpdate[] = [];
    const matching = releases.flatMap((release) => release.items.filter((entry) => entry.kind === item.kind && entry.id === item.id).map((entry) => ({ release, entry })));
    matching.sort((left, right) => compareVersions(left.entry.version, right.entry.version));
    for (const { release, entry } of matching) {
      if (compareVersions(entry.version, item.version) <= 0) continue;
      if (entry.kind === "extension" && !extensionReleaseOwned(entry)) continue;
      if (!visibleRelease(release, input.channel, input.testing)) continue;
      if (heldRelease(release, input.channel, input.testing)) {
        held.push(planned(release, entry, item.version, "held", input.testing));
        continue;
      }
      const ready = compareVersions(item.version, entry.after) >= 0 && entry.needs.every((version) => compareVersions(item.version, version) >= 0);
      if (ready) candidates.push(planned(release, entry, item.version, "ready", input.testing));
      else waiting.push(planned(release, entry, item.version, "waiting", input.testing));
    }
    const ranked = [...candidates, ...waiting, ...held];
    const top = ranked.sort((left, right) => IMPORTANCE_RANK[right.importance] - IMPORTANCE_RANK[left.importance])[0];
    const next = candidates[0];
    return {
      id: itemKey(item.kind, item.id),
      kind: item.kind,
      kindLabel: KIND_LABEL[item.kind],
      name: item.name,
      installed: item.version,
      available: next ? next.version : waiting.length ? "Waiting" : held.length ? "Held" : "Current",
      importance: top ? IMPORTANCE_LABEL[top.importance] : "—",
      candidates,
      waiting,
      held,
      canRemove: false,
      removeNote: "",
      usageNote: "",
      reinstall: false,
      manual: [],
      manualNote: "",
    };
  });
  const notices: StatusNotice[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const update of [...row.candidates, ...row.waiting, ...row.held]) {
      const key = `${update.releaseId}:${row.id}`;
      if (update.importance === "optional" || seen.has(key)) continue;
      seen.add(key);
      notices.push({ releaseId: update.releaseId, name: row.name, importance: update.importance, state: update.state });
    }
  }
  return { rows, notices, noticeText: noticeCopy(notices) };
}

export function noticeCopy(notices: StatusNotice[]) {
  const critical = notices.filter((notice) => notice.importance === "critical");
  const recommended = notices.filter((notice) => notice.importance === "recommended");
  const chosen = critical.length ? critical : recommended;
  if (!chosen.length) return "";
  const importance = chosen[0].importance === "critical" ? "critical" : "recommended";
  const waiting = chosen.every((notice) => notice.state === "waiting");
  const held = chosen.every((notice) => notice.state === "held");
  if (chosen.length === 1) {
    const verb = chosen[0].state === "waiting" ? "waiting" : chosen[0].state === "held" ? "held" : "ready";
    return `A ${importance} update is ${verb} for ${chosen[0].name}.`;
  }
  const label = importance === "critical" ? "Critical" : "Recommended";
  if (held) return `${label} updates are held.`;
  return waiting ? `${label} updates are waiting.` : `${label} updates are ready.`;
}

export function visibleNotices(notices: StatusNotice[], dismissals: Array<{ releaseId: string; until: string }>, now: string) {
  const hidden = new Set(dismissals.filter((item) => item.until > now).map((item) => item.releaseId));
  return notices.filter((notice) => !hidden.has(notice.releaseId));
}

export function extensionsToInstall(id: string, installed: ReadonlySet<string>, extensions: Array<{ id: string; required: boolean; dependsOn: string[] }>) {
  const byId = new Map(extensions.map((item) => [item.id, item]));
  const ordered: string[] = [];
  const seen = new Set<string>();
  function walk(current: string) {
    if (seen.has(current)) return;
    seen.add(current);
    const row = byId.get(current);
    for (const dependency of row?.dependsOn || []) walk(dependency);
    if (current !== id && (installed.has(current) || row?.required)) return;
    ordered.push(current);
  }
  walk(id);
  return ordered;
}

export function offeredFromThisBuild(input: { required: boolean; installed: boolean; removed: boolean; held: boolean; sitePackage: boolean }) {
  return !input.required && !input.installed && !input.removed && !input.held && !input.sitePackage;
}

export function availableExtensions(releases: Release[], input: { channel: ReleaseChannel; testing: boolean; installed: ReadonlySet<string>; extensions: Array<{ id: string; name: string; summary: string; required: boolean; dependsOn: string[] }> }): AvailableExtension[] {
  const byId = new Map(input.extensions.map((item) => [item.id, item]));
  const ids = new Set<string>();
  for (const release of releases) for (const item of release.items) if (item.kind === "extension") ids.add(item.id);
  const rows: AvailableExtension[] = [];
  for (const id of ids) {
    const known = byId.get(id);
    if (input.installed.has(id) || known?.required) continue;
    const matching = releases.flatMap((release) => release.items.filter((entry) => entry.kind === "extension" && entry.id === id && extensionReleaseOwned(entry)).map((entry) => ({ release, entry })));
    const usable = matching.filter(({ release }) => visibleRelease(release, input.channel, input.testing) && !heldRelease(release, input.channel, input.testing));
    usable.sort((left, right) => compareVersions(right.entry.version, left.entry.version));
    const best = usable[0];
    if (!best) continue;
    const dependencies: string[] = [];
    const seen = new Set<string>();
    function walk(current: string) {
      const row = byId.get(current);
      for (const dependency of row?.dependsOn || []) {
        if (seen.has(dependency)) continue;
        seen.add(dependency);
        const next = byId.get(dependency);
        if (next && !next.required && !input.installed.has(dependency)) dependencies.push(next.name);
        walk(dependency);
      }
    }
    walk(id);
    rows.push({
      id,
      releaseId: best.release.id,
      name: known?.name || id,
      version: best.entry.version,
      summary: known?.summary || best.entry.summary,
      files: releaseItemFiles(best.release, best.entry),
      documentation: best.entry.documentation,
      risks: best.entry.risks,
      dependencies,
      canApply: !best.release.build && Boolean(known),
      note: "",
    });
  }
  return rows.sort((left, right) => left.name.localeCompare(right.name));
}

export function extensionHasUpdate(rows: Array<{ id: string; kind: string; candidates: Array<{ canApply: boolean }> }>, id: string) {
  return rows.some((row) => row.kind === "extension" && row.id === `extension:${id}` && row.candidates.some((item) => item.canApply));
}

export function selectUpdate(rows: StatusRow[], itemId: string, releaseId: string) {
  const row = rows.find((item) => item.id === itemId);
  return row?.candidates.find((item) => item.releaseId === releaseId && item.canApply) || null;
}

export function runningBuildMatches(files: string[], disk: Record<string, string | null>, tagged: Record<string, string>) {
  return files.length > 0 && files.every((file) => disk[file] != null && disk[file] === tagged[file]);
}

export function packageNext(text: string) {
  try {
    const pkg = JSON.parse(text) as { dependencies?: { next?: unknown } };
    return typeof pkg.dependencies?.next === "string" ? pkg.dependencies.next : "";
  } catch {
    return "";
  }
}

export function coreBuildRunning(packageText: string | null, nextVersion: string) {
  return nextVersion !== "" && packageText != null && packageNext(packageText) === nextVersion;
}

export function coreBuildCanRecord(input: { channel: ReleaseChannel; nextRunning: boolean; filesMatch: boolean }) {
  return input.nextRunning && input.filesMatch;
}

export function fileDigest(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

const PROOF_PREFIX = ["app/", "components/", "lib/", "core/", "migrations/", "themes/", "packages/"];

export function releaseFileProvesTheTag(file: string) {
  return PROOF_PREFIX.some((prefix) => file.startsWith(prefix));
}

export function coreApplicationMatches(files: string[], disk: Record<string, string | null>, digests: Record<string, string>) {
  return files.filter((file) => releaseFileProvesTheTag(file)).every((file) => {
    const body = disk[file];
    return body != null && digests[file] === fileDigest(body);
  });
}

export function manifestWithCore(text: string, version: string) {
  const manifest = JSON.parse(text) as { core: string };
  manifest.core = version;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function manifestWithItem(text: string, kind: "module" | "extension", id: string, version: string) {
  const manifest = JSON.parse(text) as {
    extensions?: Array<{ id: string; version: string }>;
    modules?: Array<{ id: string; version: string }>;
  };
  if (kind === "extension") {
    const row = (manifest.extensions || []).find((item) => item.id === id);
    if (row) row.version = version;
  } else {
    const modules = manifest.modules || [];
    const row = modules.find((item) => item.id === id);
    if (row) row.version = version;
    else modules.push({ id, version });
    manifest.modules = modules;
  }
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
