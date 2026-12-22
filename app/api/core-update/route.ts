import { spawn } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { closeAbandonedCoordinatorJobs } from "@/lib/core-jobs";
import { manifestForCoreRollback, manifestForCoreUpdate, publishedCoreListed } from "@/lib/core-update";
import { parseRelease } from "@/lib/status";

export const dynamic = "force-dynamic";

const DOMAIN = /^[a-z0-9.-]{1,253}$/;

function home() {
  return path.resolve(process.cwd(), "..", "..", "..", "..", "core-updater");
}

function coordinator() {
  try {
    return new URL(process.env.APP_BASE_URL || "").host === "cp.smithworks.marketing";
  } catch {
    return false;
  }
}

function publishedCores(root: string) {
  const dir = path.join(root, "releases", "published");
  if (!fs.existsSync(dir)) return [];
  const versions: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    try {
      const release = parseRelease(JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")), true);
      for (const item of release?.items || []) {
        if (item.kind === "core" && item.id === "core") versions.push(item.version);
      }
    } catch {
      continue;
    }
  }
  return versions;
}

function sameSecret(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function registry() {
  const file = path.join(home(), "registry.json");
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  const sites: Record<string, string> = {};
  for (const [domain, secret] of Object.entries(parsed)) {
    if (typeof secret === "string") sites[domain] = secret;
  }
  return sites;
}

export async function POST(request: Request) {
  if (!coordinator()) return NextResponse.json({ error: "This server does not build client cores." }, { status: 404 });
  const header = request.headers.get("authorization") || "";
  const secret = header.startsWith("Bearer ") ? header.slice(7) : "";
  let body: { domain?: unknown; version?: unknown; manifest?: unknown; rollback?: unknown; queue?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The update request could not be read." }, { status: 400 });
  }
  const domain = typeof body.domain === "string" ? body.domain : "";
  const version = typeof body.version === "string" ? body.version : "";
  const manifest = typeof body.manifest === "string" ? body.manifest : "";
  const rollback = body.rollback === true;
  if (!DOMAIN.test(domain)) return NextResponse.json({ error: "That site cannot be updated from here." }, { status: 400 });
  if (manifest.length > 100_000) return NextResponse.json({ error: "The installed core version could not be read." }, { status: 400 });
  let sites: Record<string, string>;
  try {
    sites = registry();
  } catch {
    return NextResponse.json({ error: "The updater is not installed on this server." }, { status: 500 });
  }
  const expected = sites[domain];
  if (!expected || !secret || !sameSecret(secret, expected)) return NextResponse.json({ error: "This site is not allowed to build core." }, { status: 401 });
  const published = publishedCores(process.cwd());
  if (!publishedCoreListed(version, published)) return NextResponse.json({ error: "That core version is not published." }, { status: 409 });
  let nextManifest: string;
  try {
    nextManifest = rollback ? manifestForCoreRollback(manifest, version, published) : manifestForCoreUpdate(manifest, version);
  } catch (error) {
    const message = error instanceof Error ? error.message : "That core version is not available.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
  const script = path.join(home(), "build.mjs");
  if (!fs.existsSync(script)) return NextResponse.json({ error: "The updater is not installed on this server." }, { status: 500 });
  const jobs = path.join(home(), "jobs");
  fs.mkdirSync(jobs, { recursive: true });
  closeAbandonedCoordinatorJobs(home());
  for (const name of fs.readdirSync(jobs)) {
    if (!name.endsWith(".json")) continue;
    try {
      const job = JSON.parse(fs.readFileSync(path.join(jobs, name), "utf8")) as { domain?: string; state?: string };
      if (job.domain === domain && (job.state === "queued" || job.state === "building")) {
        if (body.queue === true) {
          const waiting = path.join(home(), "waiting", `${domain}.json`);
          fs.mkdirSync(path.dirname(waiting), { recursive: true });
          fs.writeFileSync(waiting, JSON.stringify({ domain, version, manifest: nextManifest, rollback }));
          return NextResponse.json({ queued: true, version }, { status: 202 });
        }
        return NextResponse.json({ error: "A core build is already running. Try again later." }, { status: 409 });
      }
    } catch {
      continue;
    }
  }
  const id = crypto.randomUUID();
  const file = path.join(jobs, `${id}.json`);
  fs.writeFileSync(file, JSON.stringify({ id, domain, version, manifest: nextManifest, state: "queued", message: "", startedAt: new Date().toISOString() }));
  const child = spawn(process.execPath, [script, file], { cwd: home(), detached: true, stdio: "ignore" });
  child.unref();
  return NextResponse.json({ id, state: "queued" }, { status: 202 });
}

export async function GET(request: Request) {
  if (!coordinator()) return NextResponse.json({ error: "This server does not build client cores." }, { status: 404 });
  const header = request.headers.get("authorization") || "";
  const secret = header.startsWith("Bearer ") ? header.slice(7) : "";
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[a-z0-9-]{36}$/.test(id)) return NextResponse.json({ error: "That build could not be read." }, { status: 400 });
  const file = path.join(home(), "jobs", `${id}.json`);
  if (!file.startsWith(path.join(home(), "jobs") + path.sep) || !fs.existsSync(file)) return NextResponse.json({ error: "That build could not be read." }, { status: 404 });
  let job = JSON.parse(fs.readFileSync(file, "utf8")) as { domain?: string; state?: string; message?: string };
  let sites: Record<string, string>;
  try {
    sites = registry();
  } catch {
    return NextResponse.json({ error: "The updater is not installed on this server." }, { status: 500 });
  }
  const expected = job.domain ? sites[job.domain] : "";
  if (!expected || !secret || !sameSecret(secret, expected)) return NextResponse.json({ error: "This site is not allowed to build core." }, { status: 401 });
  closeAbandonedCoordinatorJobs(home());
  job = JSON.parse(fs.readFileSync(file, "utf8")) as { domain?: string; state?: string; message?: string };
  return NextResponse.json({ id, state: job.state || "queued", message: job.message || "" });
}
