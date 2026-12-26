import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const version = process.argv[2] || "";
const rollback = process.argv[3] === "rollback";
const root = process.cwd();
const stateFile = path.join(root, "var", "core-update-state.json");
const home = path.resolve(root, "..", "..", "..", "..", "core-updater");
const api = "https://developers.hostinger.com";
const repo = "smithworks-marketing/smithworks-cp-install";
const VERSION = /^\d+\.\d+\.\d+$/;

function writeState(state, message) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  const now = new Date().toISOString();
  let startedAt = now;
  let updatedAt = now;
  try {
    const current = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    if (current.startedAt) startedAt = current.startedAt;
    if (current.message === message && current.updatedAt) updatedAt = current.updatedAt;
  } catch {
    // The first write starts the clock.
  }
  fs.writeFileSync(stateFile, JSON.stringify({ state, version, message, startedAt, updatedAt }));
}

function fail(message) {
  writeState("failed", message);
  process.exit(1);
}

function readLogin() {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(home, "host-login.json"), "utf8"));
    if (typeof parsed.token !== "string" || parsed.token.length < 16) return null;
    if (typeof parsed.username !== "string" || !parsed.username) return null;
    if (typeof parsed.domain !== "string" || !parsed.domain) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function callApi(token, method, pathname, body) {
  const response = await fetch(`${api}${pathname}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "smithworks-cp-updater" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.message === "string" ? data.message : `The host returned ${response.status}.`;
    throw new Error(message.slice(0, 180));
  }
  return data;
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

function keepPublishedReleases(source) {
  const from = path.join(root, "releases", "published");
  const to = path.join(source, "releases", "published");
  const held = path.join(source, "releases", "held");
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    if (!name.endsWith(".json")) continue;
    fs.copyFileSync(path.join(from, name), path.join(to, name));
    const heldFile = path.join(held, name);
    if (fs.existsSync(heldFile)) fs.unlinkSync(heldFile);
  }
}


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

function prepareTree(source, manifest) {
  fs.writeFileSync(path.join(source, "install", "manifest.json"), mergeBundledExtensions(manifest, source));
  keepPublishedReleases(source);
}

async function uploadArchive(token, username, domain, archivePath) {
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

function compareVersions(left, right) {
  const a = String(left).split(".").map(Number);
  const b = String(right).split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function nextManifest() {
  const text = fs.readFileSync(path.join(root, "install", "manifest.json"), "utf8");
  const manifest = JSON.parse(text);
  if (typeof manifest.core !== "string" || !VERSION.test(manifest.core)) fail("The installed core version could not be read.");
  if (!VERSION.test(version)) fail("That core version is not available.");
  if (!rollback && compareVersions(version, manifest.core) <= 0) fail("That core version is already installed.");
  if (rollback && compareVersions(version, manifest.core) >= 0) fail("That core version is not the previous one.");
  manifest.core = version;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

async function run() {
  if (!VERSION.test(version)) fail("That core version is not available.");
  const login = readLogin();
  if (!login) fail("The host login is not saved on this site.");
  writeState("building", "Downloading the published core.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-self-update-"));
  try {
    const archive = path.join(work, "tag.tar.gz");
    const uploaded = path.join(path.dirname(home), "core-packages", `core-${version}.tar.gz`);
    let nested = false;
    if (fs.existsSync(uploaded)) {
      fs.copyFileSync(uploaded, archive);
    } else {
      const packed = await fetch(`https://codeload.github.com/${repo}/tar.gz/refs/tags/v${version}`, {
        headers: { "user-agent": "smithworks-cp-updater" },
        redirect: "follow",
      });
      if (packed.ok) {
        nested = true;
        fs.writeFileSync(archive, Buffer.from(await packed.arrayBuffer()));
      } else {
        const fallback = await fetch(`https://cp.smithworks.marketing/api/core-package?version=${encodeURIComponent(version)}`, {
          headers: { "user-agent": "smithworks-cp-updater" },
          redirect: "follow",
        });
        if (!fallback.ok) fail("That published core could not be downloaded.");
        fs.writeFileSync(archive, Buffer.from(await fallback.arrayBuffer()));
      }
    }
    const source = path.join(work, "source");
    fs.mkdirSync(source);
    const extractedUploaded = nested
      ? spawnSync("tar", ["-xzf", archive, "-C", source, "--strip-components=1"], { encoding: "utf8" })
      : spawnSync("tar", ["-xzf", archive, "-C", source], { encoding: "utf8" });
    if (extractedUploaded.status !== 0) fail("The published core could not be unpacked.");
    if (!fs.existsSync(path.join(source, "install", "manifest.json"))) {
      const nested = fs.readdirSync(source).filter((name) => !name.startsWith("."));
      if (nested.length === 1 && fs.existsSync(path.join(source, nested[0], "install", "manifest.json"))) {
        const inner = path.join(source, nested[0]);
        for (const name of fs.readdirSync(inner)) fs.renameSync(path.join(inner, name), path.join(source, name));
      }
    }
    prepareTree(source, nextManifest());
    const bundle = path.join(work, `core-${version}-self.tar.gz`);
    const bundled = spawnSync("tar", ["-czf", bundle, "-C", source, "."], { encoding: "utf8" });
    if (bundled.status !== 0) fail("The published core could not be packed.");
    writeState("building", "Sending it to the host.");
    const archiveName = await uploadArchive(login.token, login.username, login.domain, bundle);
    const settingsOf = (value) => (value && typeof value.data === "object" && !value.app_type ? value.data : value || {});
    let stored = {};
    try {
      stored = settingsOf(await callApi(login.token, "GET", `/api/hosting/v1/accounts/${login.username}/websites/${encodeURIComponent(login.domain)}/nodejs/builds/settings`));
    } catch {
      stored = {};
    }
    let detected = {};
    try {
      const query = new URLSearchParams({ archive_path: archiveName });
      detected = settingsOf(await callApi(login.token, "GET", `/api/hosting/v1/accounts/${login.username}/websites/${encodeURIComponent(login.domain)}/nodejs/builds/settings/from-archive?${query}`));
    } catch {
      detected = {};
    }
    const build = await callApi(login.token, "POST", `/api/hosting/v1/accounts/${login.username}/websites/${encodeURIComponent(login.domain)}/nodejs/builds`, {
      node_version: detected.node_version || stored.node_version || 22,
      app_type: detected.app_type || stored.app_type || "next",
      root_directory: detected.root_directory || stored.root_directory || ".",
      output_directory: detected.output_directory ?? stored.output_directory ?? null,
      build_script: detected.build_script || stored.build_script || "build",
      package_manager: detected.package_manager || stored.package_manager || "npm",
      runtime: detected.runtime || stored.runtime || "node",
      source_type: "archive",
      source_options: { archive_path: archiveName, message: `Install published core ${version}.` },
    });
    const uuid = build.uuid;
    if (!uuid) fail("The host did not start the build.");
    writeState("building", "The host is building.");
    const deadline = Date.now() + 15 * 60 * 1000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10000));
      let logText = "";
      try {
        const logs = await callApi(login.token, "GET", `/api/hosting/v1/accounts/${login.username}/websites/${encodeURIComponent(login.domain)}/nodejs/builds/${uuid}/logs`);
        logText = typeof logs === "string" ? logs : logs.logs || logs.log || "";
        const stage = stageFromLog(logText);
        if (stage) writeState("building", stage);
      } catch {
        logText = "";
      }
      const status = await callApi(login.token, "GET", `/api/hosting/v1/accounts/${login.username}/websites/${encodeURIComponent(login.domain)}/nodejs/builds/${uuid}`);
      const state = status.state || status.build?.state || "";
      if (state === "completed") {
        writeState("building", "The host is switching. This site opens the new core when that finishes.");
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

run();
