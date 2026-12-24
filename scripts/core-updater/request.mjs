import fs from "node:fs";
import path from "node:path";

const version = process.argv[2] || "";
const root = process.cwd();
const stateFile = path.join(root, "var", "core-update-state.json");
const config = JSON.parse(fs.readFileSync(path.join(path.dirname(process.argv[1]), "config.json"), "utf8"));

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

try {
await run();
} catch {
  fail("The core build did not start.");
}

async function run() {
const manifest = fs.readFileSync(path.join(root, "install", "manifest.json"), "utf8");
const started = await fetch(config.coordinator, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${config.secret}` },
  body: JSON.stringify({ domain: config.domain, version, manifest }),
});
const startedBody = await started.json().catch(() => ({}));
if (!started.ok || !startedBody.id) fail(typeof startedBody.error === "string" ? startedBody.error : "The core build did not start.");
writeState("building", "Downloading the published tag.");

const deadline = Date.now() + 20 * 60 * 1000;
while (Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 5000));
  const response = await fetch(`${config.coordinator}?id=${encodeURIComponent(startedBody.id)}`, {
    headers: { authorization: `Bearer ${config.secret}` },
  });
  const body = await response.json().catch(() => ({}));
  const message = typeof body.message === "string" && body.message ? body.message : "The published core is being built.";
  if (body.state === "completed") {
    writeState("building", "The host is switching. This site opens the new core when that finishes.");
    process.exit(0);
  }
  if (body.state === "failed") fail(message);
  if (body.state === "building" || body.state === "queued") writeState("building", message);
}
fail("The core build did not finish. This site is still on the installed version.");
}
