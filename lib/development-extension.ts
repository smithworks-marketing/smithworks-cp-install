import { OperationError, highestRoleRank } from "@/lib/data/operations";
import { extensionAllows, extensionSetRole, type AccessSet } from "@/lib/extension-access";
import { currentEnabledExtensionIds, loadStoredExtensionAccess, recordInstalledExtensions, setExtensionEnabled, writeStoredExtensionAccess } from "@/lib/extension-state";
import { readStoredSearchPanel, saveSearchPanel } from "@/lib/search-panel";
import {
  developmentRecord,
  heldExtensionIds,
  saveDevelopmentRecord,
  seedDevelopmentExtension,
  takeDevelopmentRecord,
  type DevelopmentExtensionRecord,
} from "@/lib/development-settings";

export async function ensureDevelopmentExtension(id: string) {
  const existing = await developmentRecord(id);
  if (existing) return existing;
  const [enabled, access, search] = await Promise.all([
    currentEnabledExtensionIds(),
    loadStoredExtensionAccess(),
    id === "search" ? readStoredSearchPanel() : Promise.resolve(null),
  ]);
  return seedDevelopmentExtension(id, enabled.has(id), access, search);
}

export async function assertDevelopmentSet(personId: string, id: string, set: AccessSet) {
  const record = await ensureDevelopmentExtension(id);
  const rank = await highestRoleRank(personId);
  const role = extensionSetRole({ [id]: record.access }, id, set);
  if (!extensionAllows(rank, role)) throw new OperationError("You cannot do that on this extension.");
}

export async function saveDevelopmentEnabled(id: string, enabled: boolean) {
  const record = await ensureDevelopmentExtension(id);
  await saveDevelopmentRecord(id, { ...record, enabled });
}

export async function saveDevelopmentAccess(id: string, access: DevelopmentExtensionRecord["access"]) {
  const record = await ensureDevelopmentExtension(id);
  await saveDevelopmentRecord(id, { ...record, access: { ...record.access, ...access } });
}

export async function saveDevelopmentSearch(id: string, search: NonNullable<DevelopmentExtensionRecord["search"]>) {
  const record = await ensureDevelopmentExtension(id);
  await saveDevelopmentRecord(id, { ...record, search });
}

export async function promoteDevelopmentExtension(id: string, actorId: string) {
  if (!heldExtensionIds().has(id) && !(await developmentRecord(id))) return;
  const record = await developmentRecord(id);
  if (!record) return;
  await recordInstalledExtensions([id]);
  await setExtensionEnabled(id, record.enabled, actorId);
  await writeStoredExtensionAccess(id, record.access);
  if (id === "search" && record.search) await saveSearchPanel(record.search);
  await takeDevelopmentRecord(id);
}
