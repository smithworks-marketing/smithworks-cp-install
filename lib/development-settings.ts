import { heldReleases } from "@/lib/development-bench";
import { getSetting, setSetting } from "@/lib/data/operations";
import { accessRole, extensionAccessSets, type AccessSet, type ExtensionAccessMap } from "@/lib/extension-access";
import { extensionById } from "@/lib/extensions";
import type { InstructionSection } from "@/lib/ai-meta-instructions";
import { parseSearchPanel, type SearchPanelConfig } from "@/lib/search-sections";

export const DEVELOPMENT_SETTINGS_KEY = "development_extension_settings";

export type DevelopmentExtensionRecord = {
  enabled: boolean;
  access: Partial<Record<AccessSet, string>>;
  search?: SearchPanelConfig;
  meta?: {
    provider: string;
    model: string;
    testedProvider: string;
    testedModel: string;
    testedAt: string;
    introduction: string;
    sections: InstructionSection[];
  };
};

export type DevelopmentSettingsStore = Record<string, DevelopmentExtensionRecord>;

export function extensionIdForHeldItem(kind: string, id: string) {
  if ((kind !== "extension" && kind !== "module") || !extensionById(id)) return "";
  return id;
}

export function heldExtensionIdsFrom(releases: Array<{ items: Array<{ kind: string; id: string }> }>) {
  const ids = new Set<string>();
  for (const release of releases) {
    for (const item of release.items) {
      const id = extensionIdForHeldItem(item.kind, item.id);
      if (id) ids.add(id);
    }
  }
  return ids;
}

export function heldExtensionIds() {
  return heldExtensionIdsFrom(heldReleases());
}

export function parseDevelopmentStore(raw: string | null): DevelopmentSettingsStore {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const store: DevelopmentSettingsStore = {};
    for (const [id, entry] of Object.entries(value)) {
      if (!extensionById(id) || !entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const row = entry as Partial<DevelopmentExtensionRecord> & { access?: Partial<Record<AccessSet, string>> };
      const access: Partial<Record<AccessSet, string>> = {};
      const posted = row.access && typeof row.access === "object" ? row.access : {};
      for (const set of extensionAccessSets(id)) {
        const role = posted[set.key];
        if (typeof role === "string" && (accessRole(role) || ((id === "search" || id === "five-star" || id === "keep-alive") && set.key === "use" && role === "anonymous"))) access[set.key] = role;
      }
      const record: DevelopmentExtensionRecord = { enabled: row.enabled !== false, access };
      if (id === "search" && row.search) record.search = parseSearchPanel(JSON.stringify(row.search));
      if (id === "ai-meta-descriptions" && row.meta && typeof row.meta === "object" && !Array.isArray(row.meta)) record.meta = row.meta as DevelopmentExtensionRecord["meta"];
      store[id] = record;
    }
    return store;
  } catch {
    return {};
  }
}

export function applyDevelopmentEnabled(enabled: Set<string>, held: ReadonlySet<string>, store: DevelopmentSettingsStore) {
  const next = new Set(enabled);
  for (const id of held) {
    const record = store[id];
    if (!record) continue;
    if (record.enabled) next.add(id);
    else next.delete(id);
  }
  return next;
}

export function applyDevelopmentAccess(current: ExtensionAccessMap, held: ReadonlySet<string>, store: DevelopmentSettingsStore) {
  const next: ExtensionAccessMap = { ...current };
  for (const id of held) {
    const record = store[id];
    if (!record) continue;
    next[id] = { ...record.access };
  }
  return next;
}

export function seedDevelopmentRecord(id: string, enabled: boolean, access: ExtensionAccessMap, search: SearchPanelConfig | null): DevelopmentExtensionRecord {
  const record: DevelopmentExtensionRecord = { enabled, access: { ...(access[id] || {}) } };
  if (id === "search" && search) record.search = search;
  return record;
}

export async function readDevelopmentStore() {
  return parseDevelopmentStore(await getSetting(DEVELOPMENT_SETTINGS_KEY));
}

export async function writeDevelopmentStore(store: DevelopmentSettingsStore) {
  await setSetting(DEVELOPMENT_SETTINGS_KEY, JSON.stringify(store));
}

export async function developmentRecord(id: string) {
  return (await readDevelopmentStore())[id] || null;
}

export async function seedDevelopmentExtension(id: string, enabled: boolean, access: ExtensionAccessMap, search: SearchPanelConfig | null) {
  const store = await readDevelopmentStore();
  if (store[id]) return store[id];
  store[id] = seedDevelopmentRecord(id, enabled, access, search);
  await writeDevelopmentStore(store);
  return store[id];
}

export async function saveDevelopmentRecord(id: string, record: DevelopmentExtensionRecord) {
  const store = await readDevelopmentStore();
  store[id] = record;
  await writeDevelopmentStore(store);
}

export async function takeDevelopmentRecord(id: string) {
  const store = await readDevelopmentStore();
  const record = store[id] || null;
  if (!record) return null;
  delete store[id];
  await writeDevelopmentStore(store);
  return record;
}
