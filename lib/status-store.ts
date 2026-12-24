import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getSetting, recordAudit, setSetting } from "@/lib/data/operations";
import { readCoreBackupRecord, restoreCoreBuild } from "@/lib/core-backup";
import { formatSiteTime } from "@/lib/site-time";
import { loadDatabaseEnv } from "@/lib/data/env";
import { query } from "@/lib/data/db";
import { migrate } from "@/lib/data/migrate";
import { createId, nowIso } from "@/lib/data/ids";
import { acceptExtensionRelease, extensionFileOwned, extensionSectionsReady, localDocumentationTitles } from "@/lib/extension-release";
import { assembleDocumentation, loadDocFragments, sectionsForItem } from "@/lib/doc-fragments";
import { clearRemovedExtension, clearRemovedModule, enabledExtensionIds, installedExtensionIds, recordInstalledExtensions, recordRemovedExtension, recordRemovedModule, removedExtensionIds, removedModuleIds, setExtensionEnabled, shippedOff } from "@/lib/extension-state";
import { EXTENSIONS, disableBlock, extensionById } from "@/lib/extensions";
import { activeTheme } from "@/lib/data/ops/settings";
import { absentExtensionIds, documentationDirs, documentationFiles, KEPT_MODULES, moduleUseCounts, ownedDocsDir, sectionIdsFromDocs, siteSectionIds, usageSentence } from "@/lib/removal";
import { backupFiles, clearReleaseCache, installedCatalog, loadReleaseCatalog, readAhead, readPublishedPointer, restoreFiles, writeReleaseFiles } from "@/lib/status-files";
import { heldExtensionIds } from "@/lib/development-settings";
import { availableExtensions, coreApplicationMatches, coreBuildCanRecord, coreBuildRunning, extensionsToInstall, fileDigest, manifestWithCore, manifestWithItem, noticeCopy, offeredCoreVersions, offeredFromThisBuild, planStatus, releaseChannel, releaseFileProvesTheTag, runningBuildMatches, selectUpdate, visibleNotices, type Release, type StatusNotice, type StatusRow } from "@/lib/status";

const ITEM_KEY = /^(core|theme|module|extension):[a-z0-9-]+$/;

function extensionDescriptors() {
  return EXTENSIONS.map((item) => ({ id: item.id, name: item.name, summary: item.summary, required: item.required, dependsOn: item.dependsOn }));
}

const FOLDER_NOTE = "The folder is not on this server. This extension is still installed, so a new build puts the folder back and turns the extension on, including its documentation. Remove records it removed, so the section stays out of the manual after the folder returns.";

async function restoreSetting(key: string, value: string | null) {
  if (value === null) await query("DELETE FROM settings WHERE setting_key = ?", [key]);
  else await setSetting(key, value);
}

async function removalRows(rows: StatusRow[], installed: ReadonlySet<string>, removedModules: ReadonlySet<string>) {
  const root = process.cwd();
  const theme = await activeTheme().catch(() => null);
  const themeKey = theme?.theme_key || "";
  const siteIds = siteSectionIds(root);
  const countable = rows.flatMap((row) => {
    const id = row.id.slice(row.id.indexOf(":") + 1);
    return row.kind === "module" && !KEPT_MODULES.has(id) && !removedModules.has(id) ? [id] : [];
  });
  const counts = await moduleUseCounts(countable);
  const next = rows.map((row) => {
    const id = row.id.slice(row.id.indexOf(":") + 1);
    if (row.kind === "module" && removedModules.has(id)) {
      return { ...row, reinstall: true, canRemove: false, available: "Removed", removeNote: "Install puts this module and its documentation back when the documentation files are on this server." };
    }
    if (row.kind === "module" && !KEPT_MODULES.has(id)) {
      const owned = sectionIdsFromDocs(root, documentationFiles(root, documentationDirs(root, "module", id, themeKey)), `module:${id}`);
      const count = counts.get(id) || { pages: 0, templates: 0, emails: 0 };
      return {
        ...row,
        canRemove: true,
        usageNote: usageSentence(count),
        removeNote: owned.some((sectionId) => siteIds.has(sectionId))
          ? "The site file keeps a section with the same id. Remove does not delete that file. This module's own documentation is deleted."
          : "Remove deletes this module's documentation and keeps that section out of the manual.",
      };
    }
    if (row.kind === "extension") {
      const extension = extensionById(id);
      if (!extension || extension.required) return row;
      return { ...row, canRemove: true, removeNote: "Remove deletes this extension's documentation and keeps that section out of the manual. Disable leaves the files in place." };
    }
    return row;
  });
  for (const id of absentExtensionIds(installed, new Set(EXTENSIONS.map((item) => item.id)))) {
    next.push({
      id: `extension:${id}`,
      kind: "extension",
      kindLabel: "Extension",
      name: id,
      installed: "Installed",
      available: "Files missing",
      importance: "—",
      candidates: [],
      waiting: [],
      held: [],
      canRemove: true,
      removeNote: FOLDER_NOTE,
      usageNote: "",
      reinstall: false,
      manual: [],
      manualNote: "This section is out of the manual.",
    });
  }
  return next;
}

async function attachManual(rows: StatusRow[], enabled: ReadonlySet<string>, removedModules: ReadonlySet<string>) {
  const theme = await activeTheme().catch(() => null);
  const fragments = loadDocFragments(process.cwd(), { themeKey: theme?.theme_key || "" });
  return rows.map((row) => {
    const id = row.id.slice(row.id.indexOf(":") + 1);
    const owner = row.kind === "module" ? `module:${id}` : row.kind === "extension" ? `extension:${id}` : row.kind === "theme" ? `theme:${theme?.theme_key || id}` : "core";
    const found = sectionsForItem(fragments, enabled, removedModules, owner, row.kind === "module" || row.kind === "extension" ? id : "");
    const manual = row.kind === "core" ? found.map((section) => ({ ...section, parts: [] })) : found;
    let manualNote = "";
    if (!manual.length && row.kind === "module" && removedModules.has(id)) manualNote = "This section is out of the manual.";
    else if (!manual.length && row.kind === "extension" && !enabled.has(id)) manualNote = "This section is out of the manual while this extension is off.";
    else if (!manual.length) manualNote = "This item has no section in the manual.";
    return { ...row, manual, manualNote };
  });
}

export async function loadStatus() {
  const pointer = readPublishedPointer();
  const channel = releaseChannel({ hosts: pointer.developmentHosts });
  const installed = await installedExtensionIds();
  const removedExtensions = await removedExtensionIds();
  const removedModules = await removedModuleIds();
  const enabled = await enabledExtensionIds();
  const loaded = await loadReleaseCatalog(channel);
  const plan = planStatus(installedCatalog(enabled, process.cwd(), installed), loaded.releases, { channel, testing: pointer.testing });
  await offerRunningCoreBuild(plan.rows, loaded.releases);
  const available = availableExtensions(loaded.releases, { channel, testing: pointer.testing, installed, extensions: extensionDescriptors() }).map((row) => {
    const titles = localDocumentationTitles(row.id, row.files);
    return titles ? { ...row, documentation: titles } : { ...row, documentation: [] };
  });
  for (const extension of EXTENSIONS) {
    if (!removedExtensions.has(extension.id) || extension.required || available.some((row) => row.id === extension.id)) continue;
    const files = documentationFiles(process.cwd(), documentationDirs(process.cwd(), "extension", extension.id));
    const titles = localDocumentationTitles(extension.id, files) || [];
    available.push({
      id: extension.id,
      releaseId: "",
      name: extension.name,
      version: "Installed",
      summary: extension.summary,
      files,
      documentation: titles,
      risks: [],
      dependencies: [],
      canApply: titles.length > 0,
      note: titles.length ? "" : "The documentation files are not on this server. Install waits until those files are on this server.",
    });
  }
  if (channel === "development") {
    const held = heldExtensionIds();
    for (const extension of EXTENSIONS) {
      if (!offeredFromThisBuild({
        required: extension.required,
        installed: installed.has(extension.id),
        removed: removedExtensions.has(extension.id),
        held: held.has(extension.id),
        sitePackage: shippedOff(extension.id),
      }) || available.some((row) => row.id === extension.id)) continue;
      if (!fs.existsSync(path.join(process.cwd(), "core", "extensions", extension.id, "extension.json"))) continue;
      const files = documentationFiles(process.cwd(), documentationDirs(process.cwd(), "extension", extension.id));
      const titles = localDocumentationTitles(extension.id, files) || [];
      available.push({
        id: extension.id,
        releaseId: "",
        name: extension.name,
        version: "In this build",
        summary: extension.summary,
        files,
        documentation: titles,
        risks: [],
        dependencies: [],
        canApply: titles.length > 0,
        note: titles.length ? "" : "The documentation files are not on this server. Install waits until those files are on this server.",
      });
    }
  }
  available.sort((left, right) => left.name.localeCompare(right.name));
  const dismissed = await dismissalRows();
  const notices = visibleNotices(plan.notices, dismissed, nowIso());
  return {
    channel,
    testing: pointer.testing,
    publishedVersion: pointer.version,
    ahead: channel === "development" && (pointer.testing || pointer.ahead || readAhead()),
    remoteFailed: loaded.remoteFailed,
    rows: await attachManual(await removalRows(plan.rows, installed, removedModules), enabled, removedModules),
    available,
    notices,
    noticeText: noticeCopy(notices),
    backups: await listUpdateBackups(),
  };
}

export async function dismissalRows() {
  const rows = await query<Array<{ release_id: string; until_at: string }>>("SELECT release_id, until_at FROM update_dismissals");
  return rows.map((row) => ({ releaseId: row.release_id, until: row.until_at }));
}

export async function dismissUpdates(personId: string, notices: StatusNotice[]) {
  const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  for (const notice of notices) {
    await query(
      `INSERT INTO update_dismissals (person_id, release_id, until_at) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE until_at = VALUES(until_at)`,
      [personId, notice.releaseId, until],
    );
  }
}

export async function listUpdateBackups() {
  const zone = await getSetting("site_timezone").catch(() => "");
  const rows = await query<Array<{ id: string; label: string; created_at: string; includes_database: number; directory: string }>>(
    "SELECT id, label, created_at, includes_database, directory FROM update_backups ORDER BY created_at DESC",
  );
  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    created: formatSiteTime(String(row.created_at), zone || "") || String(row.created_at).slice(0, 10),
    includesDatabase: Number(row.includes_database) === 1,
    application: Boolean(readCoreBackupRecord(row.directory)),
  }));
}

async function githubFile(file: string, tag: string) {
  const token = process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_TOKEN || "";
  if (!token) throw new Error("This install cannot read the repository.");
  const response = await fetch(`https://api.github.com/repos/smithworks-marketing/smithworks-cp/contents/${file}?ref=${tag}`, {
    headers: { Accept: "application/vnd.github.raw", Authorization: `Bearer ${token}`, "User-Agent": "smithworks-cp" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("This install cannot read the repository.");
  return response.text();
}

function diskText(root: string, file: string) {
  const full = path.resolve(root, file);
  if (!full.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(full)) return null;
  return fs.readFileSync(full, "utf8");
}

async function applicationFilesMatch(release: Release, files: string[]) {
  const application = files.filter((file) => releaseFileProvesTheTag(file));
  if (!application.length) return true;
  if (application.every((file) => release.digests[file])) {
    const disk: Record<string, string | null> = {};
    for (const file of application) disk[file] = diskText(process.cwd(), file);
    return coreApplicationMatches(application, disk, release.digests);
  }
  try {
    const tagged = await readReleaseContents(release, application);
    const disk: Record<string, string | null> = {};
    for (const file of application) disk[file] = diskText(process.cwd(), file);
    return runningBuildMatches(application, disk, tagged);
  } catch {
    return false;
  }
}

async function coreUpdateOffered(release: Release, files: string[]) {
  const packageText = diskText(process.cwd(), "package.json");
  const nextRunning = release.runtime.next ? coreBuildRunning(packageText, release.runtime.next) : false;
  if (!nextRunning) return false;
  const channel = releaseChannel({ hosts: readPublishedPointer().developmentHosts });
  return coreBuildCanRecord({ channel, nextRunning, filesMatch: await applicationFilesMatch(release, files) });
}

async function offerRunningCoreBuild(rows: StatusRow[], releases: Release[]) {
  for (const row of rows) {
    if (row.kind !== "core") continue;
    for (const candidate of row.candidates) {
      if (candidate.canApply || candidate.state !== "ready") continue;
      const release = releases.find((item) => item.id === candidate.releaseId);
      if (!release?.build) continue;
      if (!await coreUpdateOffered(release, candidate.files)) continue;
      candidate.canApply = true;
      candidate.backupNote = "A backup of the installed version record is saved on this server first. Restoring it puts that record back and leaves the database as it is.";
    }
    const offered = offeredCoreVersions(row.candidates);
    if (offered.length !== row.candidates.length) {
      row.candidates = offered;
      row.available = offered[0].version;
    }
  }
}

async function readReleaseContents(release: Release, files: string[]) {
  const texts = release.texts || {};
  if (files.length && files.every((file) => typeof texts[file] === "string" && release.digests[file] === fileDigest(texts[file]))) {
    const contents: Record<string, string> = {};
    for (const file of files) contents[file] = texts[file];
    return contents;
  }
  const tag = `v${release.version}`;
  const contents: Record<string, string> = {};
  for (const file of files) contents[file] = await githubFile(file, tag);
  return contents;
}

function mysqlBin(name: "mysqldump" | "mysql") {
  if (process.env.MYSQL_BIN_DIR) return path.join(process.env.MYSQL_BIN_DIR, name);
  for (const candidate of [`/usr/bin/${name}`, `/usr/local/bin/${name}`]) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return name;
}

function safeMysqlDetail(text: string) {
  return text.replace(/password=\S+/gi, "password=***").replace(/\s+/g, " ").trim().slice(0, 180);
}

function runMysql(command: string, args: string[], inputFile = "") {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: [inputFile ? "pipe" : "ignore", "ignore", "pipe"] });
    if (inputFile && child.stdin) fs.createReadStream(inputFile).pipe(child.stdin);
    const notes: Buffer[] = [];
    child.stderr?.on("data", (chunk: Buffer) => notes.push(chunk));
    const base = command.endsWith("mysqldump") ? "The database backup could not be saved." : "That backup could not be restored.";
    const failed = () => {
      const detail = safeMysqlDetail(Buffer.concat(notes).toString("utf8"));
      return new Error(detail ? `${base} ${detail}` : base);
    };
    child.on("error", () => reject(new Error(`${base} The database program was not found.`)));
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(failed());
    });
  });
}

async function withClientFile(directory: string, run: (defaults: string) => Promise<void>) {
  loadDatabaseEnv();
  const defaults = path.join(directory, "client.cnf");
  const host = process.env.DATABASE_HOST || "127.0.0.1";
  const port = process.env.DATABASE_PORT || "3306";
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(defaults, `[client]\nuser=${process.env.DATABASE_USER}\npassword=${process.env.DATABASE_PASSWORD}\nhost=${host}\nport=${port}\n`, { mode: 0o600 });
  try {
    await run(defaults);
  } finally {
    fs.rmSync(defaults, { force: true });
  }
}

export async function dumpDatabase(file: string) {
  await withClientFile(path.dirname(file), async (defaults) => {
    await runMysql(mysqlBin("mysqldump"), [`--defaults-extra-file=${defaults}`, "--no-tablespaces", "--skip-lock-tables", `--result-file=${file}`, process.env.DATABASE_NAME || ""]);
  });
}

export async function restoreDatabase(file: string) {
  await withClientFile(path.dirname(file), async (defaults) => {
    await runMysql(mysqlBin("mysql"), [`--defaults-extra-file=${defaults}`, process.env.DATABASE_NAME || ""], file);
  });
}

async function catalog() {
  const pointer = readPublishedPointer();
  const channel = releaseChannel({ hosts: pointer.developmentHosts });
  const installed = await installedExtensionIds();
  const enabled = await enabledExtensionIds();
  const loaded = await loadReleaseCatalog(channel);
  const plan = planStatus(installedCatalog(enabled, process.cwd(), installed), loaded.releases, { channel, testing: pointer.testing });
  await offerRunningCoreBuild(plan.rows, loaded.releases);
  const available = availableExtensions(loaded.releases, { channel, testing: pointer.testing, installed, extensions: extensionDescriptors() });
  return { loaded, plan, available, installed };
}

async function copyReleaseFiles(input: { actorId: string; releaseId: string; itemId: string; label: string; files: string[]; contents: Record<string, string>; extensionIds: string[]; install: boolean; record?: { kind: "module" | "extension"; id: string; version: string } }) {
  const root = process.cwd();
  for (const extensionId of input.extensionIds) {
    const item = { id: extensionId, kind: "extension", files: input.files.filter((file) => extensionFileOwned(extensionId, file)) };
    if (!acceptExtensionRelease(item, input.contents)) throw new Error("That extension's documentation does not meet the standard.");
  }
  const id = createId();
  const directory = path.join(root, "var", "status-backups", id);
  backupFiles(root, input.record ? [...new Set([...input.files, "install/manifest.json"])] : input.files, directory);
  const dumped = input.files.some((file) => file.startsWith("migrations/"));
  if (dumped) await dumpDatabase(path.join(directory, "database.sql"));
  const previousInstalled = input.install ? await getSetting("extensions_installed") : null;
  const previousDisabled = input.install ? await getSetting("extensions_disabled") : null;
  const previousEnabled = input.install ? await getSetting("extensions_enabled") : null;
  const previousRemoved = input.install ? await getSetting("extensions_removed") : null;
  try {
    const contents = { ...input.contents };
    if (input.record) {
      const manifestFile = "install/manifest.json";
      const current = contents[manifestFile] || diskText(root, manifestFile);
      if (current) contents[manifestFile] = manifestWithItem(current, input.record.kind, input.record.id, input.record.version);
    }
    writeReleaseFiles(root, contents);
    if (dumped) await migrate();
    for (const extensionId of input.extensionIds) {
      const accepted = acceptExtensionRelease({ id: extensionId, kind: "extension", files: input.files.filter((file) => extensionFileOwned(extensionId, file)) }, input.contents);
      if (!accepted || !extensionSectionsReady(root, extensionId, accepted.sectionIds)) throw new Error("That extension's documentation does not meet the standard.");
    }
    if (input.install) {
      await recordInstalledExtensions(input.extensionIds);
      for (const extensionId of input.extensionIds) await setExtensionEnabled(extensionId, true, input.actorId);
    }
  } catch (error) {
    restoreFiles(root, directory);
    if (dumped) await restoreDatabase(path.join(directory, "database.sql")).catch(() => undefined);
    if (input.install) {
      if (previousInstalled === null) await query("DELETE FROM settings WHERE setting_key = ?", ["extensions_installed"]);
      else await setSetting("extensions_installed", previousInstalled);
      if (previousDisabled === null) await query("DELETE FROM settings WHERE setting_key = ?", ["extensions_disabled"]);
      else await setSetting("extensions_disabled", previousDisabled);
      if (previousEnabled === null) await query("DELETE FROM settings WHERE setting_key = ?", ["extensions_enabled"]);
      else await setSetting("extensions_enabled", previousEnabled);
      if (previousRemoved === null) await query("DELETE FROM settings WHERE setting_key = ?", ["extensions_removed"]);
      else await setSetting("extensions_removed", previousRemoved);
    }
    throw error instanceof Error ? error : new Error("That update is not ready.");
  }
  await query(
    `INSERT INTO update_backups (id, release_id, item_id, label, created_at, directory, includes_database)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, input.releaseId, input.itemId, input.label, nowIso(), directory, dumped ? 1 : 0],
  );
  await recordAudit({ actorId: input.actorId, action: input.install ? "status.install" : "status.update", targetType: "release", targetId: input.releaseId, result: "ok" });
  clearReleaseCache();
}

export async function applyInstalledUpdate(input: { actorId: string; itemId: string; releaseId: string }) {
  if (!ITEM_KEY.test(input.itemId)) throw new Error("That update is not ready.");
  const { loaded, plan } = await catalog();
  const chosen = selectUpdate(plan.rows, input.itemId, input.releaseId);
  const release = loaded.releases.find((item) => item.id === input.releaseId);
  if (!chosen || !release) throw new Error("That update is not ready.");
  if (release.build) {
    if (!input.itemId.startsWith("core:")) throw new Error("This update needs a new application build. This screen cannot restart the site.");
    const root = process.cwd();
    if (!await coreUpdateOffered(release, chosen.files)) throw new Error("This update needs a new application build. This screen cannot restart the site.");
    const manifestFile = "install/manifest.json";
    const current = diskText(root, manifestFile);
    if (current == null) throw new Error("That update is not ready.");
    await copyReleaseFiles({
      actorId: input.actorId,
      releaseId: release.id,
      itemId: input.itemId,
      label: `Core ${chosen.version}`,
      files: [manifestFile],
      contents: { [manifestFile]: manifestWithCore(current, chosen.version) },
      extensionIds: [],
      install: false,
    });
    return;
  }
  const extensionId = input.itemId.startsWith("extension:") ? input.itemId.slice("extension:".length) : "";
  const contents = await readReleaseContents(release, chosen.files);
  if (extensionId && !acceptExtensionRelease({ id: extensionId, kind: "extension", files: chosen.files }, contents)) throw new Error("That extension's documentation does not meet the standard.");
  const row = plan.rows.find((item) => item.id === input.itemId);
  await copyReleaseFiles({
    actorId: input.actorId,
    releaseId: release.id,
    itemId: input.itemId,
    label: `${row?.name || input.itemId} ${chosen.version}`,
    files: chosen.files,
    contents,
    extensionIds: extensionId ? [extensionId] : [],
    install: false,
    record: input.itemId.startsWith("module:")
      ? { kind: "module", id: input.itemId.slice("module:".length), version: chosen.version }
      : extensionId
        ? { kind: "extension", id: extensionId, version: chosen.version }
        : undefined,
  });
}

export async function installAvailableExtension(input: { actorId: string; itemId: string; releaseId: string }) {
  if (!/^[a-z0-9-]{1,64}$/.test(input.itemId)) throw new Error("That extension is not available.");
  if (!input.releaseId) {
    if ((await removedExtensionIds()).has(input.itemId)) {
      await installRemovedExtension(input);
      return;
    }
    await installBundledExtension(input);
    return;
  }
  if (!extensionById(input.itemId)) throw new Error("This update needs a new application build. This screen cannot restart the site.");
  const { loaded, available, installed } = await catalog();
  if (installed.has(input.itemId) || extensionById(input.itemId)?.required) throw new Error("That extension is already installed.");
  const targets = extensionsToInstall(input.itemId, installed, extensionDescriptors());
  const rows = targets.map((target) => available.find((item) => item.id === target && item.canApply && (target !== input.itemId || item.releaseId === input.releaseId)));
  if (rows.some((item) => !item)) {
    const blocked = available.find((item) => targets.includes(item.id) && !item.canApply);
    throw new Error(blocked ? "This update needs a new application build. This screen cannot restart the site." : "That extension is not available.");
  }
  const files: string[] = [];
  const contents: Record<string, string> = {};
  for (const row of rows) {
    if (!row) continue;
    const release = loaded.releases.find((item) => item.id === row.releaseId);
    if (!release || release.build) throw new Error(release?.build ? "This update needs a new application build. This screen cannot restart the site." : "That extension is not available.");
    const part = await readReleaseContents(release, row.files);
    if (!acceptExtensionRelease({ id: row.id, kind: "extension", files: row.files }, part)) throw new Error("That extension's documentation does not meet the standard.");
    files.push(...row.files);
    Object.assign(contents, part);
  }
  const names = rows.map((item) => item?.name || "").filter(Boolean);
  await copyReleaseFiles({
    actorId: input.actorId,
    releaseId: input.releaseId,
    itemId: `extension:${input.itemId}`,
    label: `${names.join(", ")} ${rows.find((item) => item?.id === input.itemId)?.version || ""}`.trim(),
    files: [...new Set(files)],
    contents,
    extensionIds: targets,
    install: true,
  });
}

async function installBundledExtension(input: { actorId: string; itemId: string }) {
  if (releaseChannel() !== "development") throw new Error("That extension is not available.");
  const extension = extensionById(input.itemId);
  if (!extension || extension.required) throw new Error("That extension is not available.");
  if (!fs.existsSync(path.join(process.cwd(), "core", "extensions", extension.id, "extension.json"))) throw new Error("That extension is not available.");
  if ((await installedExtensionIds()).has(extension.id)) throw new Error("That extension is already installed.");
  const root = process.cwd();
  const files = documentationFiles(root, documentationDirs(root, "extension", extension.id));
  const accepted = acceptExtensionRelease({ id: extension.id, kind: "extension", files }, Object.fromEntries(files.map((file) => [file, fs.readFileSync(path.join(root, file), "utf8")])));
  if (!accepted) throw new Error("That extension's documentation is not on this server.");
  const previousRemoved = await getSetting("extensions_removed");
  const previousInstalled = await getSetting("extensions_installed");
  const previousDisabled = await getSetting("extensions_disabled");
  const previousEnabled = await getSetting("extensions_enabled");
  try {
    await recordInstalledExtensions([extension.id]);
    await setExtensionEnabled(extension.id, true, input.actorId);
    if (!extensionSectionsReady(root, extension.id, accepted.sectionIds)) throw new Error("That extension's documentation does not meet the standard.");
  } catch (error) {
    await restoreSetting("extensions_removed", previousRemoved);
    await restoreSetting("extensions_installed", previousInstalled);
    await restoreSetting("extensions_disabled", previousDisabled);
    await restoreSetting("extensions_enabled", previousEnabled);
    throw error instanceof Error ? error : new Error("That extension is not available.");
  }
  await recordAudit({ actorId: input.actorId, action: "status.install", targetType: "extension", targetId: extension.id, result: "ok" });
}

async function installRemovedExtension(input: { actorId: string; itemId: string }) {
  const extension = extensionById(input.itemId);
  if (!extension || extension.required) throw new Error("That extension is not available.");
  if (!(await removedExtensionIds()).has(extension.id)) throw new Error("That extension is not available.");
  const root = process.cwd();
  const files = documentationFiles(root, documentationDirs(root, "extension", extension.id));
  const contents: Record<string, string> = {};
  for (const file of files) contents[file] = fs.readFileSync(path.join(root, file), "utf8");
  const accepted = acceptExtensionRelease({ id: extension.id, kind: "extension", files }, contents);
  if (!accepted) throw new Error("That extension's documentation is not on this server.");
  const previousRemoved = await getSetting("extensions_removed");
  const previousInstalled = await getSetting("extensions_installed");
  const previousDisabled = await getSetting("extensions_disabled");
  const previousEnabled = await getSetting("extensions_enabled");
  try {
    await recordInstalledExtensions([extension.id]);
    await setExtensionEnabled(extension.id, true, input.actorId);
    if (!extensionSectionsReady(root, extension.id, accepted.sectionIds)) throw new Error("That extension's documentation does not meet the standard.");
  } catch (error) {
    await restoreSetting("extensions_removed", previousRemoved);
    await restoreSetting("extensions_installed", previousInstalled);
    await restoreSetting("extensions_disabled", previousDisabled);
    await restoreSetting("extensions_enabled", previousEnabled);
    throw error instanceof Error ? error : new Error("That extension is not available.");
  }
  await recordAudit({ actorId: input.actorId, action: "status.install", targetType: "extension", targetId: extension.id, result: "ok" });
}

export async function installRemovedModule(input: { actorId: string; itemId: string }) {
  const id = input.itemId.replace(/^module:/, "");
  if (!/^[a-z0-9-]{1,64}$/.test(id) || KEPT_MODULES.has(id)) throw new Error("That module is not available.");
  if (!(await removedModuleIds()).has(id)) throw new Error("That module is not available.");
  const root = process.cwd();
  const theme = await activeTheme().catch(() => null);
  const files = documentationFiles(root, documentationDirs(root, "module", id, theme?.theme_key || ""));
  const sectionIds = sectionIdsFromDocs(root, files, `module:${id}`);
  if (!sectionIds.length) throw new Error("That module's documentation is not on this server.");
  const previous = await getSetting("modules_removed");
  await clearRemovedModule(id);
  const manual = assembleDocumentation(loadDocFragments(root, { themeKey: theme?.theme_key || "" }), await enabledExtensionIds(), await removedModuleIds());
  if (sectionIds.some((sectionId) => !manual.sections.some((section) => section.id === sectionId))) {
    await restoreSetting("modules_removed", previous);
    throw new Error("That module's documentation does not meet the standard.");
  }
  await recordAudit({ actorId: input.actorId, action: "status.install", targetType: "module", targetId: id, result: "ok" });
}

export async function removeInstalledItem(input: { actorId: string; itemId: string }) {
  if (!ITEM_KEY.test(input.itemId)) throw new Error("That item cannot be removed.");
  const kind = input.itemId.startsWith("module:") ? "module" : input.itemId.startsWith("extension:") ? "extension" : "";
  if (!kind) throw new Error("That item cannot be removed.");
  const id = input.itemId.slice(kind.length + 1);
  if (kind === "module" && KEPT_MODULES.has(id)) throw new Error("That module stays on this site.");
  if (kind === "module" && !fs.existsSync(path.join(process.cwd(), "core", "modules", id, "module.json"))) throw new Error("That module is not installed.");
  let wasEnabled = false;
  if (kind === "extension") {
    const extension = extensionById(id);
    if (extension?.required) throw new Error("That extension is required and stays installed.");
    const enabled = await enabledExtensionIds();
    wasEnabled = enabled.has(id);
    const block = extension ? disableBlock(id, enabled) : null;
    if (block?.reason === "dependency") throw new Error(`${extension?.name || "That extension"} stays because ${block.names.join(", ")} depends on it.`);
    if (id === "notifications" && enabled.has("resend")) throw new Error("Notifications stays on while Resend is on.");
    const installed = await installedExtensionIds();
    if (!installed.has(id)) throw new Error("That extension is not installed.");
  }
  const root = process.cwd();
  const theme = await activeTheme().catch(() => null);
  const dirs = documentationDirs(root, kind, id, theme?.theme_key || "");
  const files = documentationFiles(root, dirs);
  const owner = kind === "module" ? `module:${id}` : `extension:${id}`;
  const sectionIds = sectionIdsFromDocs(root, files, owner);
  const backupId = createId();
  const directory = path.join(root, "var", "status-backups", backupId);
  if (files.length) backupFiles(root, files, directory);
  else {
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, "backup.json"), JSON.stringify({ files: [], missing: [] }));
  }
  fs.writeFileSync(path.join(directory, "removal.json"), JSON.stringify({ kind, id, wasEnabled }));
  const previousModules = await getSetting("modules_removed");
  const previousExtensions = await getSetting("extensions_removed");
  const previousInstalled = await getSetting("extensions_installed");
  const previousDisabled = await getSetting("extensions_disabled");
  try {
    for (const dir of dirs) {
      if (!ownedDocsDir(root, dir, id)) throw new Error("That documentation cannot be removed.");
      fs.rmSync(dir, { recursive: true, force: true });
    }
    if (kind === "module") await recordRemovedModule(id);
    else await recordRemovedExtension(id);
    const left = loadDocFragments(root, { themeKey: theme?.theme_key || "" }).filter((fragment) => fragment.owner === owner && sectionIds.includes(fragment.id));
    if (left.length) throw new Error("That documentation is still in the manual.");
  } catch (error) {
    if (files.length) restoreFiles(root, directory);
    await restoreSetting("modules_removed", previousModules);
    await restoreSetting("extensions_removed", previousExtensions);
    await restoreSetting("extensions_installed", previousInstalled);
    await restoreSetting("extensions_disabled", previousDisabled);
    throw error instanceof Error ? error : new Error("That item cannot be removed.");
  }
  const name = kind === "extension" ? extensionById(id)?.name || id : id;
  await query(
    `INSERT INTO update_backups (id, release_id, item_id, label, created_at, directory, includes_database)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [backupId, "remove", input.itemId, `Remove ${name}`, nowIso(), directory, 0],
  );
  await recordAudit({ actorId: input.actorId, action: "status.remove", targetType: kind, targetId: id, result: "ok" });
}

function switchCoreBuild(hostVersion: string) {
  restoreCoreBuild(hostVersion);
}

export async function restoreInstalledBackup(input: { actorId: string; backupId: string }) {
  const rows = await query<Array<{ id: string; directory: string; includes_database: number; label: string }>>(
    "SELECT id, directory, includes_database, label FROM update_backups WHERE id = ?",
    [input.backupId],
  );
  const backup = rows[0];
  if (!backup) throw new Error("That backup could not be restored.");
  const application = readCoreBackupRecord(backup.directory);
  if (application) {
    switchCoreBuild(application.hostVersion);
    await recordAudit({ actorId: input.actorId, action: "status.restore", targetType: "backup", targetId: backup.id, result: "ok", detail: backup.label });
    clearReleaseCache();
    return;
  }
  if (!backup.directory.startsWith(path.join(process.cwd(), "var", "status-backups") + path.sep)) throw new Error("That backup could not be restored.");
  restoreFiles(process.cwd(), backup.directory);
  if (Number(backup.includes_database) === 1) await restoreDatabase(path.join(backup.directory, "database.sql"));
  const removalPath = path.join(backup.directory, "removal.json");
  if (fs.existsSync(removalPath)) {
    const removal = JSON.parse(fs.readFileSync(removalPath, "utf8")) as { kind?: string; id?: string; wasEnabled?: boolean };
    if (removal.kind === "module" && removal.id) await clearRemovedModule(removal.id);
    if (removal.kind === "extension" && removal.id) {
      await clearRemovedExtension(removal.id);
      if (extensionById(removal.id)) {
        await recordInstalledExtensions([removal.id]);
        if (removal.wasEnabled) await setExtensionEnabled(removal.id, true, input.actorId);
      } else {
        const installed = await installedExtensionIds();
        installed.add(removal.id);
        await setSetting("extensions_installed", JSON.stringify([...installed].sort()));
      }
    }
  }
  await recordAudit({ actorId: input.actorId, action: "status.restore", targetType: "backup", targetId: backup.id, result: "ok", detail: backup.label });
  clearReleaseCache();
}
