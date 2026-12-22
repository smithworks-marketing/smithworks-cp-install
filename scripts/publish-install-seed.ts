import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { extractZip, listZip, writeZip } from "../lib/backup-archive";
import { INSTALL_SEED_CATALOG } from "../lib/starter-source";

const BACKUP_URL = "https://cp-starter.smithworks.marketing/api/starter-backup";
const RELEASES_URL = "https://cp.smithworks.marketing/api/releases";
const PUBLIC_REPO = "git@github.com:smithworks-marketing/smithworks-cp-install.git";
const SEED_FILE_URL = "https://github.com/smithworks-marketing/smithworks-cp-install/raw/main/seed/seed.zip";
const CODE_ENTRIES = [
  "app",
  "components",
  "lib",
  "core",
  "themes",
  "packages",
  "migrations",
  "install",
  "scripts",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.mjs",
  "middleware.ts",
  "instrumentation.ts",
  "instrumentation.node.ts",
  "VERSIONING.md",
];
const SKIP = new Set(["node_modules", ".next", ".git", "var"]);
const DELETE_TABLES = [
  "contact_grants",
  "api_keys",
  "doc_links",
  "password_resets",
  "announcement_dismissals",
  "announcement_reads",
  "update_dismissals",
  "dashboard_arrangements",
  "memberships",
  "group_members",
  "invitations",
  "people",
];
const CLEAR_PERSON = [
  ["pages", "author_id", "NULL"],
  ["submissions", "person_id", "NULL"],
  ["dashboards", "person_id", "NULL"],
  ["site_visits", "person_id", "NULL"],
  ["audit_events", "actor_id", "NULL"],
  ["contacts", "owner_id", "''"],
  ["forms", "contact_owner_id", "''"],
] as const;

function arg(name: string) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] || "" : "";
}

function run(command: string, args: string[], options: { cwd?: string; input?: string; allowFail?: boolean } = {}) {
  return new Promise<{ code: number; stdout: string }>((resolve, reject) => {
    const child = spawn(command, args, { cwd: options.cwd });
    const notes: Buffer[] = [];
    let stdout = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => notes.push(chunk));
    child.on("error", () => reject(new Error(`${path.basename(command)} could not start.`)));
    if (options.input) child.stdin.end(options.input);
    else child.stdin.end();
    child.on("close", (code) => {
      const status = code ?? 1;
      if (status !== 0 && !options.allowFail) {
        const note = path.join(os.tmpdir(), "swcp-install-seed-command.err");
        fs.writeFileSync(note, Buffer.concat(notes), { mode: 0o600 });
        reject(new Error(`${path.basename(command)} exited ${status}`));
        return;
      }
      resolve({ code: status, stdout });
    });
  });
}

function mysqlBin(name: "mysqld" | "mysql" | "mysqldump" | "mysqladmin") {
  const candidates = ["/opt/homebrew/bin", "/usr/bin", "/usr/sbin", "/usr/local/bin"];
  for (const directory of candidates) {
    const file = path.join(directory, name);
    if (fs.existsSync(file)) return file;
  }
  return name;
}

function skipName(name: string) {
  return SKIP.has(name) || name === ".env" || name.startsWith(".env.") || name === ".DS_Store" || name.endsWith(".tsbuildinfo");
}

function copyTree(source: string, destination: string) {
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink()) return;
  if (skipName(path.basename(source))) return;
  if (stat.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const name of fs.readdirSync(source)) copyTree(path.join(source, name), path.join(destination, name));
    return;
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  fs.chmodSync(destination, 0o644);
}

function walkFiles(directory: string, found: string[] = []) {
  for (const name of fs.readdirSync(directory)) {
    const file = path.join(directory, name);
    if (fs.statSync(file).isDirectory()) walkFiles(file, found);
    else found.push(file);
  }
  return found;
}

function assertNoSecrets(directory: string) {
  const markers = ["DATABASE_PASSWORD=", "BEGIN OPENSSH PRIVATE KEY", "BEGIN RSA PRIVATE KEY", "ghp_", "gho_", "github_pat_"];
  for (const file of walkFiles(directory)) {
    if (file.endsWith("seed.zip")) continue;
    const text = fs.readFileSync(file, "utf8");
    if (markers.some((marker) => text.includes(marker))) throw new Error(`Remove the secret from ${path.basename(file)} before publishing.`);
  }
}

function coreVersion(directory: string) {
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, "install", "manifest.json"), "utf8")) as { core?: unknown };
  if (typeof manifest.core !== "string" || !manifest.core) throw new Error("The install has no core version.");
  return manifest.core;
}

async function publishedCore(version: string) {
  const response = await fetch(RELEASES_URL, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("The published releases could not be read.");
  const catalog = await response.json() as { releases?: Array<{ id?: string }> };
  return (catalog.releases || []).some((release) => release.id === `core-${version}`);
}

async function downloadBackup(destination: string) {
  const response = await fetch(BACKUP_URL, { signal: AbortSignal.timeout(180000) });
  if (!response.ok) throw new Error("The cp-starter backup could not be downloaded.");
  fs.writeFileSync(destination, Buffer.from(await response.arrayBuffer()), { mode: 0o600 });
}

async function startMysql(work: string) {
  const data = path.join(work, "data");
  const socket = path.join(work, "mysql.sock");
  const pid = path.join(work, "mysql.pid");
  fs.mkdirSync(data, { recursive: true, mode: 0o700 });
  await run(mysqlBin("mysqld"), ["--initialize-insecure", `--datadir=${data}`]);
  const log = fs.openSync(path.join(work, "mysql.log"), "w", 0o600);
  const child = spawn(mysqlBin("mysqld"), [`--datadir=${data}`, `--socket=${socket}`, `--pid-file=${pid}`, "--skip-networking", "--mysqlx=OFF"], {
    detached: true,
    stdio: ["ignore", log, log],
  });
  child.unref();
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (fs.existsSync(socket)) return socket;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("The temporary database did not start.");
}

async function mysql(socket: string, sql: string, database = "") {
  const args = [`--socket=${socket}`, "-u", "root", "--protocol=socket"];
  if (database) args.push(database);
  args.push("-N", "-e", sql);
  return (await run(mysqlBin("mysql"), args)).stdout;
}

async function columnReady(socket: string, table: string, column: string) {
  const count = await mysql(socket, `SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'seed' AND table_name = '${table}' AND column_name = '${column}'`, "seed");
  return Number(count.trim()) > 0;
}

async function tableReady(socket: string, table: string) {
  const count = await mysql(socket, `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'seed' AND table_name = '${table}'`, "seed");
  return Number(count.trim()) > 0;
}

function blankResend(raw: string) {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    parsed.apiKey = "";
    parsed.accessToken = "";
    parsed.refreshToken = "";
    parsed.tokenExpiresAt = "";
    return JSON.stringify(parsed);
  } catch {
    return "";
  }
}

function sqlString(value: string) {
  return `'${value.replaceAll("\\", "\\\\").replaceAll("'", "''")}'`;
}

async function scrubDatabase(socket: string, source: string, destination: string) {
  await mysql(socket, "CREATE DATABASE seed");
  await run(mysqlBin("mysql"), [`--socket=${socket}`, "-u", "root", "--protocol=socket", "seed"], { input: fs.readFileSync(source, "utf8") });
  const lines = ["SET FOREIGN_KEY_CHECKS=0"];
  for (const [table, column, value] of CLEAR_PERSON) {
    if (await columnReady(socket, table, column)) lines.push(`UPDATE \`${table}\` SET \`${column}\` = ${value}`);
  }
  if (await tableReady(socket, "organization_hubspot")) {
    lines.push("UPDATE organization_hubspot SET owner_person_id = '', access_token = '', refresh_token = '', token_expires_at = ''");
  }
  for (const table of DELETE_TABLES) {
    if (await tableReady(socket, table)) lines.push(`DELETE FROM \`${table}\``);
  }
  if (await tableReady(socket, "grants") && await columnReady(socket, "grants", "person_id")) {
    lines.push("DELETE FROM grants WHERE person_id IS NOT NULL AND person_id <> ''");
  }
  if (await tableReady(socket, "settings")) {
    lines.push("DELETE FROM settings WHERE setting_key = 'site_admin_id'");
    lines.push("UPDATE settings SET setting_value = '' WHERE setting_key IN ('resend_webhook_secret', 'hubspot_client_secret', 'ai_keys')");
    const resend = (await mysql(socket, "SELECT setting_value FROM settings WHERE setting_key = 'resend'", "seed")).trim();
    if (resend) lines.push(`UPDATE settings SET setting_value = ${sqlString(blankResend(resend))} WHERE setting_key = 'resend'`);
  }
  await run(mysqlBin("mysql"), [`--socket=${socket}`, "-u", "root", "--protocol=socket", "seed"], { input: `${lines.join(";\n")};\n` });
  const people = await tableReady(socket, "people") ? Number((await mysql(socket, "SELECT COUNT(*) FROM people", "seed")).trim()) : 0;
  const keys = await tableReady(socket, "api_keys") ? Number((await mysql(socket, "SELECT COUNT(*) FROM api_keys", "seed")).trim()) : 0;
  if (people !== 0 || keys !== 0) throw new Error("The seed still has accounts.");
  await run(mysqlBin("mysqldump"), [`--socket=${socket}`, "-u", "root", "--protocol=socket", "--no-tablespaces", "--skip-lock-tables", "--set-gtid-purged=OFF", `--result-file=${destination}`, "seed"]);
  const dump = stripHostedDump(fs.readFileSync(destination, "utf8"));
  fs.writeFileSync(destination, dump, { mode: 0o600 });
  if (/re_[A-Za-z0-9]{8,}/.test(dump) || /ghp_[A-Za-z0-9]+/.test(dump) || /github_pat_[A-Za-z0-9_]+/.test(dump)) {
    throw new Error("The seed still has a token.");
  }
  if (/SQL_LOG_BIN|GTID_PURGED/.test(dump)) throw new Error("The seed still requires a privileged database user.");
}

function stripHostedDump(dump: string) {
  return dump
    .split("\n")
    .filter((line) => !/^SET @MYSQLDUMP_TEMP_LOG_BIN /.test(line) && !/^SET @@SESSION\.SQL_LOG_BIN/.test(line) && !/^SET @@GLOBAL\.GTID_PURGED/.test(line))
    .join("\n");
}

function hasSeedSetup(directory: string) {
  const file = path.join(directory, "lib", "starter-source.ts");
  return fs.existsSync(file) && fs.readFileSync(file, "utf8").includes(INSTALL_SEED_CATALOG);
}

function writeApplication(source: string, destination: string) {
  for (const name of fs.readdirSync(destination)) {
    if (name === ".git" || name === "seed") continue;
    fs.rmSync(path.join(destination, name), { recursive: true, force: true });
  }
  for (const entry of CODE_ENTRIES) {
    const from = path.join(source, entry);
    if (fs.existsSync(from)) copyTree(from, path.join(destination, entry));
  }
  fs.copyFileSync(path.join(process.cwd(), "scripts", "install-public-readme.md"), path.join(destination, "README.md"));
  fs.writeFileSync(path.join(destination, ".gitignore"), "node_modules\n.next\n.env\n.env.*\nvar\n", { mode: 0o644 });
  assertNoSecrets(destination);
}

function writeSeed(destination: string, zip: string, createdAt: string, core: string) {
  const directory = path.join(destination, "seed");
  fs.mkdirSync(directory, { recursive: true, mode: 0o755 });
  fs.copyFileSync(zip, path.join(directory, "seed.zip"));
  fs.chmodSync(path.join(directory, "seed.zip"), 0o644);
  const record = { createdAt, core, url: SEED_FILE_URL };
  fs.writeFileSync(path.join(destination, "seed.json"), `${JSON.stringify(record, null, 2)}\n`, { mode: 0o644 });
}

async function git(destination: string, args: string[], ssh: string) {
  const env = { ...process.env };
  if (ssh) env.GIT_SSH_COMMAND = ssh;
  await new Promise<void>((resolve, reject) => {
    const child = spawn("git", args, { cwd: destination, env });
    child.on("error", () => reject(new Error("git could not start.")));
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`git ${args[0]} exited ${code}`));
    });
  });
}

async function deployKey() {
  const key = process.env.INSTALL_DEPLOY_KEY || "";
  if (!key) return { ssh: "", file: "" };
  const file = path.join(os.tmpdir(), `swcp-install-key-${process.pid}`);
  fs.writeFileSync(file, key.endsWith("\n") ? key : `${key}\n`, { mode: 0o600 });
  const known = path.join(os.tmpdir(), "swcp-install-known-hosts");
  const scanned = await run("ssh-keyscan", ["-t", "ed25519", "github.com"]);
  fs.writeFileSync(known, scanned.stdout, { mode: 0o644 });
  return { ssh: `ssh -i ${file} -o IdentitiesOnly=yes -o UserKnownHostsFile=${known}`, file };
}

async function openCheckout(work: string, destination: string, pushing: boolean, ssh: string) {
  if (!pushing) {
    fs.mkdirSync(destination, { recursive: true });
    return destination;
  }
  const checkout = path.join(work, "repo");
  const cloned = await new Promise<boolean>((resolve) => {
    const child = spawn("git", ["clone", ssh ? PUBLIC_REPO : "https://github.com/smithworks-marketing/smithworks-cp-install.git", checkout], {
      env: ssh ? { ...process.env, GIT_SSH_COMMAND: ssh } : process.env,
    });
    child.on("close", (code) => resolve(code === 0));
  });
  if (!cloned) fs.mkdirSync(checkout, { recursive: true });
  return checkout;
}

async function publish(destination: string, ssh: string) {
  if (!fs.existsSync(path.join(destination, ".git"))) {
      await git(destination, ["init"], ssh);
      await git(destination, ["checkout", "-B", "main"], ssh);
      await git(destination, ["remote", "add", "origin", ssh ? PUBLIC_REPO : "https://github.com/smithworks-marketing/smithworks-cp-install.git"], ssh);
    }
    await git(destination, ["add", "-A"], ssh);
    const status = await new Promise<string>((resolve, reject) => {
      const child = spawn("git", ["status", "--porcelain"], { cwd: destination });
      let stdout = "";
      child.stdout.on("data", (chunk: Buffer) => {
        stdout += chunk.toString("utf8");
      });
      child.on("close", (code) => {
        if (code === 0) resolve(stdout);
        else reject(new Error("git status failed"));
      });
    });
    if (!status.trim()) {
      console.log("The public install is already this backup.");
      return;
    }
    await git(destination, ["commit", "-m", "Publish the current cp-starter install."], ssh);
    await git(destination, ["push", "-u", "origin", "main"], ssh);
}

async function main() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "swcp-install-"));
  fs.chmodSync(work, 0o700);
  const backup = arg("--backup") || path.join(work, "backup.zip");
  const codeOverride = arg("--code");
  const destination = arg("--dest") || path.join(os.tmpdir(), "swcp-install-repo");
  if (!arg("--backup")) await downloadBackup(backup);
  const unpacked = path.join(work, "unpacked");
  extractZip(backup, unpacked);
  const backupCode = path.join(unpacked, "code");
  const backupCore = coreVersion(backupCode);
  if (!(await publishedCore(backupCore))) {
    console.log(`The backup core ${backupCore} is not a published release.`);
    return;
  }
  const application = codeOverride || (hasSeedSetup(backupCode) ? backupCode : "");
  if (application) {
    const version = coreVersion(application);
    if (!(await publishedCore(version))) {
      console.log(`The application core ${version} is not a published release.`);
      return;
    }
  }
  let socket = "";
  try {
    socket = await startMysql(work);
    const database = path.join(work, "database.sql");
    await scrubDatabase(socket, path.join(unpacked, "database.sql"), database);
    const seedRoot = path.join(work, "seed-root");
    fs.mkdirSync(seedRoot, { mode: 0o700 });
    fs.copyFileSync(database, path.join(seedRoot, "database.sql"));
    const files = path.join(unpacked, "files");
    if (fs.existsSync(files)) copyTree(files, path.join(seedRoot, "files"));
    const zip = path.join(work, "seed.zip");
    writeZip(zip, seedRoot, ["database.sql", "files"].filter((name) => fs.existsSync(path.join(seedRoot, name))));
    const names = listZip(zip);
    if (!names.some((name) => name === "database.sql" || name.endsWith("/database.sql"))) throw new Error("The seed zip has no database.");
    const pushing = process.argv.includes("--push");
    const key = await deployKey();
    const checkout = await openCheckout(work, destination, pushing, key.ssh);
    if (application) writeApplication(application, checkout);
    else if (!fs.existsSync(path.join(checkout, "package.json"))) throw new Error("The backup does not include the seed setup.");
    const createdAt = new Date(fs.statSync(backup).mtime).toISOString();
    const meta = await fetch(`${BACKUP_URL}?meta=1`, { signal: AbortSignal.timeout(30000) });
    const recorded = meta.ok ? await meta.json() as { createdAt?: string } : {};
    const version = application ? coreVersion(application) : backupCore;
    writeSeed(checkout, zip, recorded.createdAt || createdAt, version);
    console.log(`seed ${recorded.createdAt || createdAt} core ${version} files ${names.length}`);
    if (pushing) await publish(checkout, key.ssh);
    if (key.file) fs.rmSync(key.file, { force: true });
  } finally {
    if (socket) await run(mysqlBin("mysqladmin"), [`--socket=${socket}`, "-u", "root", "--protocol=socket", "shutdown"], { allowFail: true });
    fs.rmSync(work, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "The install could not be published.";
  console.error(message);
  process.exit(1);
});
