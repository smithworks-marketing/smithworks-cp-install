import { developmentScreenOpen } from "@/lib/development-bench";
import { applyDevelopmentAccess, applyDevelopmentEnabled, heldExtensionIds, readDevelopmentStore } from "@/lib/development-settings";
import { loadManifest } from "@/lib/data/manifest";
import { highestRoleRank, personRoleKeys, recordAudit, getSetting, setSetting, OperationError } from "@/lib/data/operations";
import { roleRank } from "@/lib/data/permissions";
import { accessRole, extensionAllows, extensionSetRole, HELP_EXTRA_ROLES, readExtensionAccess, type AccessSet, type ExtensionAccessMap } from "@/lib/extension-access";
import { EXTENSIONS, dependencyClosure, disableBlock, extensionById } from "@/lib/extensions";

const STATE_KEY = "extensions_disabled";
const ENABLED_KEY = "extensions_enabled";
const INSTALLED_KEY = "extensions_installed";
const REMOVED_KEY = "extensions_removed";
const MODULES_REMOVED_KEY = "modules_removed";
const ACCESS_KEY = "extension_access";

export function shippedOff(id: string) {
  const client = loadManifest().clientPackages.find((item) => item.id === id);
  return Boolean(client && !client.enabled);
}

async function storedDisabled() {
  const raw = await getSetting(STATE_KEY);
  if (!raw) return [] as string[];
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

async function storedEnabled() {
  const raw = await getSetting(ENABLED_KEY);
  if (!raw) return [] as string[];
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function parseIdSet(raw: string | null) {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return new Set<string>();
  }
}

function bundledInThisBuild(id: string) {
  return loadManifest().extensions.some((item) => item.id === id && item.bundled);
}

export async function installedExtensionIds() {
  const stored = parseIdSet(await getSetting(INSTALLED_KEY));
  if (stored) {
    const removed = await removedExtensionIds();
    let changed = false;
    for (const item of EXTENSIONS) {
      if (item.required || stored.has(item.id) || removed.has(item.id) || shippedOff(item.id) || !bundledInThisBuild(item.id)) continue;
      stored.add(item.id);
      changed = true;
    }
    if (changed) await setSetting(INSTALLED_KEY, JSON.stringify([...stored].sort()));
    return stored;
  }
  const explicit = new Set(await storedEnabled());
  const seeded = EXTENSIONS.filter((item) => item.required || !shippedOff(item.id) || explicit.has(item.id)).map((item) => item.id);
  await setSetting(INSTALLED_KEY, JSON.stringify(seeded));
  return new Set(seeded);
}

export async function removedExtensionIds() {
  return parseIdSet(await getSetting(REMOVED_KEY)) || new Set<string>();
}

export async function removedModuleIds() {
  return parseIdSet(await getSetting(MODULES_REMOVED_KEY)) || new Set<string>();
}

export async function recordRemovedExtension(id: string) {
  const removed = await removedExtensionIds();
  removed.add(id);
  await setSetting(REMOVED_KEY, JSON.stringify([...removed].sort()));
  const installed = await installedExtensionIds();
  installed.delete(id);
  await setSetting(INSTALLED_KEY, JSON.stringify([...installed].sort()));
  const disabled = new Set(await storedDisabled());
  disabled.add(id);
  await setSetting(STATE_KEY, JSON.stringify([...disabled]));
}

export async function clearRemovedExtension(id: string) {
  const removed = await removedExtensionIds();
  removed.delete(id);
  await setSetting(REMOVED_KEY, JSON.stringify([...removed].sort()));
}

export async function recordRemovedModule(id: string) {
  const removed = await removedModuleIds();
  removed.add(id);
  await setSetting(MODULES_REMOVED_KEY, JSON.stringify([...removed].sort()));
}

export async function clearRemovedModule(id: string) {
  const removed = await removedModuleIds();
  removed.delete(id);
  await setSetting(MODULES_REMOVED_KEY, JSON.stringify([...removed].sort()));
}

export async function recordInstalledExtensions(ids: string[]) {
  const installed = await installedExtensionIds();
  const removed = await removedExtensionIds();
  for (const id of ids) {
    if (!extensionById(id)) throw new OperationError("That extension is not installed.");
    installed.add(id);
    removed.delete(id);
  }
  await setSetting(INSTALLED_KEY, JSON.stringify([...installed].sort()));
  await setSetting(REMOVED_KEY, JSON.stringify([...removed].sort()));
}

export async function currentEnabledExtensionIds() {
  const installed = await installedExtensionIds();
  const removed = await removedExtensionIds();
  const disabled = new Set(await storedDisabled());
  const enabled = new Set<string>();
  for (const item of EXTENSIONS) {
    if (removed.has(item.id)) continue;
    if (item.required || (installed.has(item.id) && !disabled.has(item.id))) enabled.add(item.id);
  }
  for (const id of disabled) {
    if (EXTENSIONS.find((item) => item.id === id)?.required) continue;
    if (disableBlock(id, enabled)) continue;
    enabled.delete(id);
  }
  if (enabled.has("resend") && !removed.has("notifications")) enabled.add("notifications");
  else enabled.delete("notifications");
  if (developmentScreenOpen() && extensionById("development") && !removed.has("development")) enabled.add("development");
  if (developmentScreenOpen() && extensionById("ai-meta-descriptions") && !removed.has("ai-meta-descriptions") && !disabled.has("ai-meta-descriptions")) enabled.add("ai-meta-descriptions");
  if (extensionById("masquerade") && !removed.has("masquerade") && !disabled.has("masquerade")) enabled.add("masquerade");
  for (const id of ["favorites", "activity", "five-star", "keep-alive"]) {
    if (developmentScreenOpen() && shippedOff(id)) continue;
    if (extensionById(id) && !removed.has(id) && !disabled.has(id)) enabled.add(id);
  }
  return enabled;
}

export async function enabledExtensionIds() {
  return applyDevelopmentEnabled(await currentEnabledExtensionIds(), heldExtensionIds(), await readDevelopmentStore());
}

export async function loadStoredExtensionAccess() {
  return readExtensionAccess(await getSetting(ACCESS_KEY));
}

export async function loadExtensionAccess() {
  return applyDevelopmentAccess(await loadStoredExtensionAccess(), heldExtensionIds(), await readDevelopmentStore());
}

export async function writeStoredExtensionAccess(id: string, roles: Partial<Record<AccessSet, string>>) {
  const current = await loadStoredExtensionAccess();
  const next: ExtensionAccessMap = { ...current, [id]: { ...current[id], ...roles } };
  await setSetting(ACCESS_KEY, JSON.stringify(next));
  return next[id];
}

export async function extensionMenuAccess(personId: string) {
  return { rank: await highestRoleRank(personId), roles: await loadExtensionAccess() };
}

export async function extensionViewerRank(personId: string | null) {
  if (!personId) return roleRank("anonymous");
  const keys = await personRoleKeys(personId);
  return keys.reduce((rank, key) => Math.max(rank, roleRank(key)), roleRank("anonymous"));
}

export async function canUseSearch(personId: string | null) {
  if (!(await enabledExtensionIds()).has("search")) return false;
  const role = extensionSetRole(await loadExtensionAccess(), "search", "use");
  return extensionAllows(await extensionViewerRank(personId), role);
}

export async function assertExtensionSet(personId: string, id: string, set: AccessSet) {
  const rank = await highestRoleRank(personId);
  const role = extensionSetRole(await loadStoredExtensionAccess(), id, set);
  if (!extensionAllows(rank, role)) throw new OperationError("You cannot do that on this extension.");
}

export async function saveExtensionAccess(input: { actorId: string; id: string; roles: Partial<Record<AccessSet, string>> }) {
  await assertExtensionSet(input.actorId, input.id, "permissions");
  const extension = extensionById(input.id);
  if (!extension) throw new OperationError("That extension is not installed.");
  const current = await loadStoredExtensionAccess();
  const next: ExtensionAccessMap = { ...current, [input.id]: { ...current[input.id] } };
  for (const [key, role] of Object.entries(input.roles)) {
    if (input.id === "get-help" && key === "use" && role.startsWith("roles:")) {
      const extras = role.slice("roles:".length).split(",").map((item) => item.trim()).filter((item) => (HELP_EXTRA_ROLES as readonly string[]).includes(item));
      next[input.id].use = `roles:${extras.join(",")}`;
      continue;
    }
    if (input.id === "search" && key === "use" && role === "anonymous") {
      next[input.id].use = "anonymous";
      continue;
    }
    if (input.id === "five-star" && key === "use" && role === "anonymous") {
      next[input.id].use = "anonymous";
      continue;
    }
    if (input.id === "keep-alive" && key === "use" && role === "anonymous") {
      next[input.id].use = "anonymous";
      continue;
    }
    if (input.id === "five-star" && key === "edit" && role === "anonymous") {
      throw new OperationError("Anonymous User cannot give a rating.");
    }
    if ((key === "permissions" || key === "configure" || key === "use" || key === "edit") && role && accessRole(role)) {
      if (input.id === "get-help" && role === "staff") throw new OperationError("Admin keeps Get help.");
      next[input.id][key] = role;
    }
  }
  await setSetting(ACCESS_KEY, JSON.stringify(next));
  await recordAudit({
    actorId: input.actorId,
    action: "extension.access",
    targetType: "extension",
    targetId: input.id,
    result: "ok",
    detail: next[input.id],
  });
}

export async function assertExtensionEnabled(id: string) {
  const enabled = await enabledExtensionIds();
  if (!enabled.has(id)) throw new OperationError("That extension is off.");
}

function turnOff(id: string, enabled: ReadonlySet<string>, explicit: Set<string>, disabled: Set<string>) {
  const extension = extensionById(id);
  const block = disableBlock(id, enabled);
  if (block?.reason === "required") throw new OperationError(`${extension?.name || "That extension"} is required and stays enabled.`);
  if (block?.reason === "dependency") throw new OperationError(`${extension?.name || "That extension"} stays enabled because ${block.names.join(", ")} depends on it.`);
  explicit.delete(id);
  disabled.add(id);
}

export async function setExtensionEnabled(id: string, on: boolean, actorId: string) {
  const extension = extensionById(id);
  if (!extension) throw new OperationError("That extension is not installed.");
  const enabled = await enabledExtensionIds();
  const disabled = new Set(await storedDisabled());
  const explicit = new Set(await storedEnabled());
  if (id === "notifications" && on && !enabled.has("resend")) throw new OperationError("Turn Resend on. Notifications turns on with it.");
  if (id === "notifications" && !on && enabled.has("resend")) throw new OperationError("Notifications stays on while Resend is on.");
  if (on) {
    if ((await removedExtensionIds()).has(id)) throw new OperationError("That extension is removed. Install it from Status.");
    const installed = await installedExtensionIds();
    for (const item of dependencyClosure(id)) {
      const row = extensionById(item);
      if (row && !row.required && !installed.has(item)) throw new OperationError("That extension is not installed.");
      disabled.delete(item);
      explicit.add(item);
    }
    if (id === "resend") {
      disabled.delete("notifications");
      explicit.add("notifications");
    }
  } else if (id === "resend") {
    turnOff("notifications", enabled, explicit, disabled);
    turnOff("resend", enabled, explicit, disabled);
  } else {
    turnOff(id, enabled, explicit, disabled);
  }
  for (const item of EXTENSIONS) if (item.required) disabled.delete(item.id);
  await setSetting(STATE_KEY, JSON.stringify([...disabled]));
  await setSetting(ENABLED_KEY, JSON.stringify([...explicit]));
  await recordAudit({
    actorId,
    action: on ? "extension.enable" : "extension.disable",
    targetType: "extension",
    targetId: id,
    result: "ok",
  });
  if (!on && id === "search") {
    const { stripSearchPlacements } = await import("@/lib/search-panel");
    await stripSearchPlacements();
  }
}

export async function dropUnshippedExtension(id: string) {
  if (extensionById(id)) return;
  const installed = parseIdSet(await getSetting(INSTALLED_KEY));
  const removed = parseIdSet(await getSetting(REMOVED_KEY));
  const disabled = new Set(await storedDisabled());
  const enabled = new Set(await storedEnabled());
  if (installed?.has(id)) {
    installed.delete(id);
    await setSetting(INSTALLED_KEY, JSON.stringify([...installed].sort()));
  }
  if (removed?.has(id)) {
    removed.delete(id);
    await setSetting(REMOVED_KEY, JSON.stringify([...removed].sort()));
  }
  if (disabled.has(id)) {
    disabled.delete(id);
    await setSetting(STATE_KEY, JSON.stringify([...disabled]));
  }
  if (enabled.has(id)) {
    enabled.delete(id);
    await setSetting(ENABLED_KEY, JSON.stringify([...enabled]));
  }
  const raw = await getSetting(ACCESS_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !(id in parsed)) return;
    delete parsed[id];
    await setSetting(ACCESS_KEY, JSON.stringify(parsed));
  } catch {
    return;
  }
}
