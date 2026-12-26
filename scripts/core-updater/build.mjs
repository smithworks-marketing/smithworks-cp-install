import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const home = path.dirname(fileURLToPath(import.meta.url));
const jobFile = process.argv[2];
const username = "u141896888";
const api = "https://developers.hostinger.com";
const repo = "smithworks-marketing/smithworks-cp";

function readJob() {
  return JSON.parse(fs.readFileSync(jobFile, "utf8"));
}

function writeJob(patch) {
  const job = readJob();
  fs.writeFileSync(jobFile, JSON.stringify({ ...job, ...patch }));
}

function fail(message) {
  writeJob({ state: "failed", message });
  process.exit(1);
}

function envValue(file, key) {
  if (!fs.existsSync(file)) return "";
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.startsWith(`${key}=`)) continue;
    return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
  }
  return "";
}

async function accessToken() {
  const apiFile = path.join(home, "api-token");
  if (fs.existsSync(apiFile)) {
    const token = fs.readFileSync(apiFile, "utf8").trim();
    if (token) return token;
    fail("The host login is not available.");
  }
  const file = path.join(home, "credentials.json");
  const creds = JSON.parse(fs.readFileSync(file, "utf8"));
  if (creds.expires_at > Date.now() + 60_000 && creds.access_token) return creds.access_token;
  const params = new URLSearchParams();
  params.set("grant_type", "refresh_token");
  params.set("refresh_token", creds.refresh_token);
  params.set("client_id", creds.client_id);
  const response = await fetch("https://auth.hostinger.com/api/external/v1/oauth-server/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "hostinger-mcp-server/0.0.0" },
    body: params,
  });
  if (!response.ok) fail("The host login could not be refreshed.");
  const tokens = await response.json();
  const next = {
    client_id: creds.client_id,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token || creds.refresh_token,
    expires_at: Date.now() + (Number(tokens.expires_in) - 60) * 1000,
  };
  fs.writeFileSync(file, JSON.stringify(next));
  fs.chmodSync(file, 0o600);
  return next.access_token;
}

async function callApi(token, method, pathname, body) {
  const response = await fetch(`${api}${pathname}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "hostinger-mcp-server/0.0.0" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.message === "string" ? data.message : `The host returned ${response.status}.`;
    throw new Error(message.slice(0, 180));
  }
  return data;
}

function githubToken() {
  const fromEnv = process.env.GITHUB_RELEASES_TOKEN || "";
  if (fromEnv) return fromEnv;
  return envValue("/home/u141896888/domains/cp.smithworks.marketing/hbuilds/config/.env", "GITHUB_RELEASES_TOKEN");
}

function siteCustomPath(file) {
  const parts = path.resolve(file).split(path.sep);
  const domains = parts.indexOf("domains");
  return domains >= 0 && parts[domains + 2] === "custom";
}

function refuseClientCustom(file) {
  if (siteCustomPath(file)) fail("The installer does not copy or replace a site's custom files.");
}

const INSTALLER_FILES = new Set([
  "lib/core-update.ts",
  "lib/core-backup.ts",
  "lib/core-jobs.ts",
  "instrumentation.node.ts",
  "lib/core-host.ts",
  "lib/core-build-lines.ts",
  "lib/status-store.ts",
  "lib/custom-site.ts",
  "lib/data/blog-ready.ts",
  "lib/theme-files.ts",
  "lib/site-backup.ts",
  "lib/modules.ts",
  "lib/doc-fragments.ts",
  "lib/extensions.ts",
  "lib/extension-access.ts",
  "lib/page-slug.ts",
  "components/CoreStatus.tsx",
  "components/CoreBuildWatch.tsx",
  "components/core-build.css",
  "components/StatusBoard.tsx",
  "app/api/core-update/route.ts",
  "app/api/core-build/route.ts",
  "app/admin/core-update/actions.ts",
  "app/admin/core-update/page.tsx",
  "app/admin/status/page.tsx",
  "public/brand/blacksmith.webp",
  "public/brand/blacksmith-still.png",
  "scripts/stage-release-files.mjs",
]);

function assertInstallerFile(relative) {
  const normalized = relative.split(path.sep).join("/");
  if (!INSTALLER_FILES.has(normalized)) fail(`The installer does not copy ${normalized}.`);
}

function copyTree(from, to) {
  refuseClientCustom(from);
  refuseClientCustom(to);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
}

function fillFromHook(source, relative) {
  assertInstallerFile(relative);
  const from = path.join(home, "hook", relative);
  if (!fs.existsSync(from)) fail(`The updater is missing ${relative}.`);
  const to = path.join(source, relative);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  copyTree(from, to);
}

function ensureInstallerFiles(source) {
  fillFromHook(source, "public/brand/blacksmith.webp");
  fillFromHook(source, "public/brand/blacksmith-still.png");
  ensureStageScript(source);
  ensureBackupClock(source);
}

function ensureStageScript(source) {
  const pkg = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"));
  const relative = "scripts/stage-release-files.mjs";
  if (String(pkg.scripts?.build || "").includes(relative) && !fs.existsSync(path.join(source, relative))) fillFromHook(source, relative);
}

function ensureBackupClock(source) {
  const file = path.join(source, "lib/status-store.ts");
  let text = fs.readFileSync(file, "utf8");
  if (!text.includes("created_at.slice(0, 10)")) return;
  if (!text.includes('from "@/lib/site-time"')) {
    text = text.replace(
      'import { getSetting, recordAudit, setSetting } from "@/lib/data/operations";',
      'import { getSetting, recordAudit, setSetting } from "@/lib/data/operations";\nimport { formatSiteTime } from "@/lib/site-time";',
    );
  }
  text = text.replace(
    "export async function listUpdateBackups() {\n  const rows = await query",
    "export async function listUpdateBackups() {\n  const zone = await getSetting(\"site_timezone\").catch(() => \"\");\n  const rows = await query",
  );
  text = text.replace(
    "created: row.created_at.slice(0, 10),",
    "created: formatSiteTime(String(row.created_at), zone || \"\") || String(row.created_at).slice(0, 10),",
  );
  fs.writeFileSync(file, text);
}

function stageFromLog(text) {
  const clean = String(text).replace(/\u001b\[[0-9;]*m/g, "");
  let heading = "";
  for (const line of clean.split("\n")) {
    const match = line.match(/==>\s*(.+)/);
    if (match) heading = match[1].trim();
  }
  if (/install/i.test(heading)) return "The host is installing.";
  if (/build/i.test(heading)) return "The host is building.";
  if (/extract/i.test(heading)) return "The host is unpacking the release.";
  if (/prepar/i.test(heading)) return "The host is preparing the build.";
  return "";
}

function failureSentence(text) {
  const clean = String(text).replace(/\u001b\[[0-9;]*m/g, "");
  const missing = clean.match(/Can't resolve '([^']+)'/);
  if (missing) return `The host build failed. This site is still on the installed version. The compiler could not find ${missing[1]}.`;
  if (/Failed to compile/.test(clean)) return "The host build failed. This site is still on the installed version. The compiler stopped.";
  const staged = clean.match(/^Missing (.+)$/m);
  if (staged) return `The host build failed. This site is still on the installed version. The build could not find ${staged[1].split("/").pop()}.`;
  const absent = clean.match(/Cannot find module '([^']+)'/);
  if (absent) return `The host build failed. This site is still on the installed version. The build could not find ${absent[1].split("/").pop()}.`;
  if (/Failed to type check/.test(clean)) return "The host build failed. This site is still on the installed version. The type check stopped.";
  return "The host build failed. This site is still on the installed version.";
}

export const HOOK_OVERLAYS = [...INSTALLER_FILES].filter((relative) => !["app/admin/status/page.tsx", "public/brand/blacksmith.webp", "public/brand/blacksmith-still.png", "scripts/stage-release-files.mjs"].includes(relative));

export 
function mergeBundledExtensions(siteManifest, source) {
  const incomingPath = path.join(source, "install", "manifest.json");
  if (!fs.existsSync(incomingPath)) return siteManifest;
  let current;
  let incoming;
  try {
    current = JSON.parse(siteManifest);
    incoming = JSON.parse(fs.readFileSync(incomingPath, "utf8"));
  } catch {
    return siteManifest;
  }
  if (!Array.isArray(current.extensions) || !Array.isArray(incoming.extensions)) return siteManifest;
  const ids = new Set(current.extensions.map((item) => item && item.id).filter(Boolean));
  for (const item of incoming.extensions) {
    if (!item || item.bundled !== true || !item.id || ids.has(item.id)) continue;
    current.extensions.push(item);
    ids.add(item.id);
  }
  return `${JSON.stringify(current, null, 2)}\n`;
}

function prepareTree(source, version, manifest) {
  const hook = path.join(home, "hook");
  ensureInstallerFiles(source);
  for (const relative of HOOK_OVERLAYS) {
    assertInstallerFile(relative);
    const from = path.join(hook, relative);
    const to = path.join(source, relative);
    if (!fs.existsSync(from)) fail(`The updater is missing ${relative}.`);
    if (fs.existsSync(to) && fs.readFileSync(from).equals(fs.readFileSync(to))) continue;
    if (fs.existsSync(to)) continue;
    copyTree(from, to);
  }
  const statusPage = path.join(source, "app/admin/status/page.tsx");
  if (!fs.readFileSync(statusPage, "utf8").includes("CoreStatus")) fillFromHook(source, "app/admin/status/page.tsx");
  const statusLib = path.join(source, "lib/status.ts");
  const statusText = fs.readFileSync(statusLib, "utf8");
  if (!statusText.includes("function coreInstallerReady")) {
    const fn = `export function coreInstallerReady(installed: string, available: string) {\n  if (!VERSION.test(available)) return false;\n  return compareVersions(available, installed) > 0;\n}\n\n`;
    if (!statusText.includes("export function compareVersions")) fail("This core cannot show the installer.");
    fs.writeFileSync(statusLib, statusText.replace("export function compareVersions", `${fn}export function compareVersions`));
  }
  fs.writeFileSync(path.join(source, "install", "manifest.json"), mergeBundledExtensions(manifest, source));
  keepPublishedReleases(source);
}

function keepSiteUpdater(domain, source) {
  const dest = path.join("/home", username, "domains", domain, "core-updater");
  fs.mkdirSync(dest, { recursive: true });
  for (const name of ["core-self-update.mjs", "core-restore.mjs", "core-package-apply.mjs"]) {
    const from = path.join(source, "scripts", name);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(dest, name));
  }
}

function keepPublishedReleases(source) {
  const publishedRoot = path.resolve(home, "..", "hbuilds", "current", "nodejs", "releases", "published");
  if (!fs.existsSync(publishedRoot)) fail("The published release list is not on this server.");
  const dest = path.join(source, "releases", "published");
  fs.mkdirSync(dest, { recursive: true });
  let copied = 0;
  for (const name of fs.readdirSync(publishedRoot)) {
    if (!name.endsWith(".json")) continue;
    fs.copyFileSync(path.join(publishedRoot, name), path.join(dest, name));
    const held = path.join(source, "releases", "held", name);
    if (fs.existsSync(held)) fs.rmSync(held);
    copied += 1;
  }
  if (!copied) fail("The published release list is empty.");
}

async function uploadArchive(token, domain, archivePath) {
  const creds = await callApi(token, "POST", "/api/hosting/v1/files/upload-urls", { username, domain });
  const url = String(creds.url || "").replace(/\/$/, "");
  const name = path.basename(archivePath);
  const target = `${url}/${encodeURIComponent(name)}?override=true`;
  const size = fs.statSync(archivePath).size;
  const headers = { "X-Auth": creds.auth_key, "X-Auth-Rest": creds.rest_auth_key, "Tus-Resumable": "1.0.0" };
  const created = await fetch(target, { method: "POST", headers: { ...headers, "Upload-Length": String(size), "Upload-Offset": "0" } });
  if (created.status !== 201) throw new Error("The archive could not be sent to the host.");
  const patched = await fetch(target, {
    method: "PATCH",
    headers: { ...headers, "Upload-Offset": "0", "Content-Type": "application/offset+octet-stream" },
    body: fs.readFileSync(archivePath),
  });
  if (patched.status !== 204 && patched.status !== 200) throw new Error("The archive upload did not finish.");
  return name;
}

async function main() {
  const job = readJob();
  writeJob({ state: "building", message: "Downloading the published tag." });
  const token = githubToken();
  if (!token) fail("The published core could not be downloaded.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-update-"));
  try {
    const archive = path.join(work, "tag.tar.gz");
    const packed = await fetch(`https://api.github.com/repos/${repo}/tarball/refs/tags/v${job.version}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "smithworks-cp-updater" },
      redirect: "follow",
    });
    if (!packed.ok) fail("That published core has no tag.");
    fs.writeFileSync(archive, Buffer.from(await packed.arrayBuffer()));
    const source = path.join(work, "source");
    fs.mkdirSync(source);
    const extracted = spawnSync("tar", ["-xzf", archive, "-C", source, "--strip-components=1"], { encoding: "utf8" });
    if (extracted.status !== 0) fail("The published core could not be unpacked.");
    prepareTree(source, job.version, job.manifest);
    keepSiteUpdater(job.domain, source);
    const bundle = path.join(work, `core-${job.version}-${job.id}.tar.gz`);
    const bundled = spawnSync("tar", ["-czf", bundle, "-C", source, "."], { encoding: "utf8" });
    if (bundled.status !== 0) fail("The published core could not be packed.");
    writeJob({ state: "building", message: "Sending it to the host." });
    const hostToken = await accessToken();
    const archiveName = await uploadArchive(hostToken, job.domain, bundle);
    const settingsOf = (value) => (value && typeof value.data === "object" && !value.app_type ? value.data : value || {});
    let stored = {};
    try {
      stored = settingsOf(await callApi(hostToken, "GET", `/api/hosting/v1/accounts/${username}/websites/${encodeURIComponent(job.domain)}/nodejs/builds/settings`));
    } catch {
      stored = {};
    }
    let detected = {};
    try {
      const query = new URLSearchParams({ archive_path: archiveName });
      detected = settingsOf(await callApi(hostToken, "GET", `/api/hosting/v1/accounts/${username}/websites/${encodeURIComponent(job.domain)}/nodejs/builds/settings/from-archive?${query}`));
    } catch {
      detected = {};
    }
    const build = await callApi(hostToken, "POST", `/api/hosting/v1/accounts/${username}/websites/${encodeURIComponent(job.domain)}/nodejs/builds`, {
      node_version: detected.node_version || stored.node_version || 22,
      app_type: detected.app_type || stored.app_type || "next",
      root_directory: detected.root_directory || stored.root_directory || ".",
      output_directory: detected.output_directory ?? stored.output_directory ?? null,
      build_script: detected.build_script || stored.build_script || "build",
      package_manager: detected.package_manager || stored.package_manager || "npm",
      runtime: detected.runtime || stored.runtime || "node",
      source_type: "archive",
      source_options: { archive_path: archiveName, message: `Install published core ${job.version}.` },
    });
    const uuid = build.uuid;
    if (!uuid) fail("The host did not start the build.");
    writeJob({ state: "building", message: "The host is building." });
    const deadline = Date.now() + 15 * 60 * 1000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10000));
      let logText = "";
      try {
        const logs = await callApi(hostToken, "GET", `/api/hosting/v1/accounts/${username}/websites/${encodeURIComponent(job.domain)}/nodejs/builds/${uuid}/logs`);
        logText = typeof logs === "string" ? logs : logs.logs || logs.log || "";
        const stage = stageFromLog(logText);
        if (stage) writeJob({ state: "building", message: stage });
      } catch {
        logText = "";
      }
      const status = await callApi(hostToken, "GET", `/api/hosting/v1/accounts/${username}/websites/${encodeURIComponent(job.domain)}/nodejs/builds/${uuid}`);
      const state = status.state || status.build?.state || "";
      if (state === "completed") {
        writeJob({ state: "completed", message: "The host is switching. This site opens the new core when that finishes." });
        return;
      }
      if (state === "failed") fail(failureSentence(logText));
    }
    fail("The host build did not finish. This site is still on the installed version.");
  } catch (error) {
    fail(error instanceof Error ? error.message : "The core build failed.");
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function docHashes(source) {
  const root = path.join(source, "core", "docs");
  const found = {};
  if (!fs.existsSync(root)) return found;
  for (const name of fs.readdirSync(root)) {
    const file = path.join(root, name);
    if (!fs.statSync(file).isFile()) continue;
    found[name] = createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  }
  return found;
}

async function packCheck(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    process.stderr.write("That published core has no tag.\n");
    process.exit(1);
  }
  const token = githubToken();
  if (!token) {
    process.stderr.write("The published core could not be downloaded.\n");
    process.exit(1);
  }
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-pack-check-"));
  try {
    const archive = path.join(work, "tag.tar.gz");
    const packed = await fetch(`https://api.github.com/repos/${repo}/tarball/refs/tags/v${version}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "smithworks-cp-updater" },
      redirect: "follow",
    });
    if (!packed.ok) {
      process.stderr.write("That published core has no tag.\n");
      process.exit(1);
    }
    fs.writeFileSync(archive, Buffer.from(await packed.arrayBuffer()));
    const source = path.join(work, "source");
    fs.mkdirSync(source);
    const extracted = spawnSync("tar", ["-xzf", archive, "-C", source, "--strip-components=1"], { encoding: "utf8" });
    if (extracted.status !== 0) {
      process.stderr.write("The published core could not be unpacked.\n");
      process.exit(1);
    }
    const before = docHashes(source);
    prepareTree(source, version, `${JSON.stringify({ core: version }, null, 2)}\n`);
    const after = docHashes(source);
    const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((name) => before[name] !== after[name]);
    const manifest = JSON.parse(fs.readFileSync(path.join(source, "install", "manifest.json"), "utf8"));
    const stage = fs.existsSync(path.join(source, "scripts", "stage-release-files.mjs"));
    if (changed.length || manifest.core !== version || !stage) {
      process.stderr.write(`docs ${changed.join(",") || "same"}\nmanifest ${manifest.core}\nstage ${stage}\n`);
      process.exit(1);
    }
    process.stdout.write(`pack ${version} docs ${Object.keys(after).length} manifest ${manifest.core} stage yes\n`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

async function packTo(dir, version, manifestFile) {
  const stop = (message) => {
    process.stderr.write(`${message}\n`);
    process.exit(1);
  };
  if (!dir || !version || !manifestFile) stop("The pack needs a directory, a version, and a manifest.");
  const token = githubToken();
  if (!token) stop("The published core could not be downloaded.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-pack-"));
  try {
    const archive = path.join(work, "tag.tar.gz");
    const packed = await fetch(`https://api.github.com/repos/${repo}/tarball/refs/tags/v${version}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "smithworks-cp-updater" },
      redirect: "follow",
    });
    if (!packed.ok) stop("That published core has no tag.");
    fs.writeFileSync(archive, Buffer.from(await packed.arrayBuffer()));
    const source = path.join(work, "source");
    fs.mkdirSync(source);
    const extracted = spawnSync("tar", ["-xzf", archive, "-C", source, "--strip-components=1"], { encoding: "utf8" });
    if (extracted.status !== 0) stop("The published core could not be unpacked.");
    prepareTree(source, version, fs.readFileSync(manifestFile, "utf8"));
    fs.rmSync(dir, { recursive: true, force: true });
    fs.cpSync(source, dir, { recursive: true });
    process.stdout.write(`packed ${version} ${dir}\n`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain && process.argv[2] === "--pack-check") await packCheck(process.argv[3] || "");
else if (isMain && process.argv[2] === "--pack-to") await packTo(process.argv[3] || "", process.argv[4] || "", process.argv[5] || "");
else if (isMain) main();
