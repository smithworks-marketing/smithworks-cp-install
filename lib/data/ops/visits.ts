import { displayName } from "../../profile-text";
import { classifyVisit, visitBot, visitDevice, visitPath, type VisitSource } from "../../visit-source";
import { query } from "../db";
import { createId, nowIso } from "../ids";

const MAX_ENGAGED_MS = 30 * 60 * 1000;

export async function recordVisit(input: {
  path: string;
  title: string;
  referrer: string;
  search: string;
  siteHost: string;
  userAgent: string;
  personId: string;
  visitorKey: string;
  sessionKey: string;
  clientId?: string;
}) {
  const path = visitPath(input.path);
  if (!path || visitBot(input.userAgent)) return null;
  const id = /^[0-9a-f-]{36}$/i.test(String(input.clientId || "")) ? String(input.clientId) : createId();
  const existing = await query<Array<{ id: string; visitor_key: string; session_key: string }>>(
    "SELECT id, visitor_key, session_key FROM site_visits WHERE id = ? LIMIT 1",
    [id],
  );
  if (existing[0]) return { id: existing[0].id, visitorKey: input.visitorKey || existing[0].visitor_key, sessionKey: input.sessionKey || existing[0].session_key };
  const visitorKey = input.visitorKey || createId();
  const returning = input.visitorKey ? 1 : 0;
  const prior = input.sessionKey ? await sessionSource(input.sessionKey) : null;
  const sessionKey = input.sessionKey || createId();
  const landed = prior ? 0 : 1;
  const classified = prior
    ? { source: prior.source, host: prior.referrer_host, campaign: prior.campaign }
    : classifyVisit({ referrer: input.referrer, search: input.search, siteHost: input.siteHost });
  const pageTitle = await titleForPath(path, input.title);
  await query(
    `INSERT INTO site_visits
      (id, path, title, person_id, visitor_key, session_key, source, referrer_host, campaign, device, returning_visit, landed, started_at, engaged_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      id,
      path,
      pageTitle,
      input.personId || null,
      visitorKey,
      sessionKey,
      classified.source,
      classified.host,
      classified.campaign,
      visitDevice(input.userAgent),
      returning,
      landed,
      nowIso(),
    ],
  );
  return { id, visitorKey, sessionKey };
}

export async function touchVisit(input: { id: string; sessionKey: string; ms: number }) {
  const ms = Math.max(0, Math.min(MAX_ENGAGED_MS, Math.round(Number(input.ms) || 0)));
  if (!input.id || !input.sessionKey || !ms) return;
  await query(
    "UPDATE site_visits SET engaged_ms = ? WHERE id = ? AND session_key = ? AND engaged_ms < ?",
    [ms, input.id, input.sessionKey, ms],
  );
}

async function sessionSource(sessionKey: string) {
  const rows = await query<Array<{ source: VisitSource; referrer_host: string; campaign: string }>>(
    "SELECT source, referrer_host, campaign FROM site_visits WHERE session_key = ? ORDER BY started_at ASC LIMIT 1",
    [sessionKey],
  );
  return rows[0] || null;
}

async function titleForPath(path: string, fallback: string) {
  const clean = String(fallback || "").replace(/<[^>]*>/g, "").trim().slice(0, 255);
  if (path === "/") {
    const home = await query<Array<{ title: string }>>(
      "SELECT title FROM pages WHERE is_homepage = 1 AND status = 'published' AND company_id IS NULL LIMIT 1",
    );
    if (home[0]?.title) return String(home[0].title).slice(0, 255);
  } else {
    const rows = await query<Array<{ title: string }>>(
      "SELECT title FROM pages WHERE slug = ? AND company_id IS NULL AND status = 'published' LIMIT 1",
      [path.slice(1)],
    );
    if (rows[0]?.title) return String(rows[0].title).slice(0, 255);
  }
  return clean || path;
}

function count(value: unknown) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number : 0;
}

export async function visitStamps(since: string) {
  const rows = await query<Array<{ started_at: string }>>("SELECT started_at FROM site_visits WHERE started_at >= ?", [since]);
  return rows.map((row) => row.started_at);
}

export async function visitReport(since: string) {
  const [totals, seen, bounce, time, sourceSessions, sourceViews, devices, campaigns, pages, bounces, visitors] = await Promise.all([
    query<Array<{ views: number; visitors: number; sessions: number }>>(
      `SELECT COUNT(*) AS views, COUNT(DISTINCT visitor_key) AS visitors, COUNT(DISTINCT session_key) AS sessions
       FROM site_visits WHERE started_at >= ?`,
      [since],
    ),
    query<Array<{ new_visitors: number; returning_visitors: number }>>(
      `SELECT SUM(CASE WHEN first_seen >= ? THEN 1 ELSE 0 END) AS new_visitors,
              SUM(CASE WHEN first_seen < ? THEN 1 ELSE 0 END) AS returning_visitors
       FROM (
         SELECT v.visitor_key, MIN(older.started_at) AS first_seen
         FROM site_visits v
         INNER JOIN site_visits older ON older.visitor_key = v.visitor_key
         WHERE v.started_at >= ?
         GROUP BY v.visitor_key
       ) seen`,
      [since, since, since],
    ),
    query<Array<{ sessions: number; bounced: number }>>(
      `SELECT COUNT(*) AS sessions, SUM(CASE WHEN pages = 1 THEN 1 ELSE 0 END) AS bounced
       FROM (
         SELECT session_key, COUNT(*) AS pages
         FROM site_visits
         WHERE started_at >= ?
         GROUP BY session_key
       ) sessions`,
      [since],
    ),
    query<Array<{ avg_ms: number | null }>>(
      "SELECT AVG(engaged_ms) AS avg_ms FROM site_visits WHERE started_at >= ? AND engaged_ms > 0",
      [since],
    ),
    query<Array<{ source: string; sessions: number }>>(
      "SELECT source, COUNT(*) AS sessions FROM site_visits WHERE started_at >= ? AND landed = 1 GROUP BY source",
      [since],
    ),
    query<Array<{ source: string; views: number }>>(
      "SELECT source, COUNT(*) AS views FROM site_visits WHERE started_at >= ? GROUP BY source",
      [since],
    ),
    query<Array<{ device: string; visitors: number }>>(
      "SELECT device, COUNT(DISTINCT visitor_key) AS visitors FROM site_visits WHERE started_at >= ? GROUP BY device",
      [since],
    ),
    query<Array<{ campaign: string; sessions: number }>>(
      `SELECT campaign, COUNT(DISTINCT session_key) AS sessions
       FROM site_visits WHERE started_at >= ? AND campaign <> '' GROUP BY campaign`,
      [since],
    ),
    query<Array<{ path: string; title: string; views: number; visitors: number; entrances: number; avg_ms: number | null }>>(
      `SELECT path, MAX(title) AS title, COUNT(*) AS views, COUNT(DISTINCT visitor_key) AS visitors,
              SUM(landed) AS entrances, AVG(CASE WHEN engaged_ms > 0 THEN engaged_ms END) AS avg_ms
       FROM site_visits WHERE started_at >= ? GROUP BY path`,
      [since],
    ),
    query<Array<{ path: string; bounces: number }>>(
      `SELECT v.path, SUM(CASE WHEN v.landed = 1 AND s.pages = 1 THEN 1 ELSE 0 END) AS bounces
       FROM site_visits v
       INNER JOIN (
         SELECT session_key, COUNT(*) AS pages
         FROM site_visits WHERE started_at >= ?
         GROUP BY session_key
       ) s ON s.session_key = v.session_key
       WHERE v.started_at >= ?
       GROUP BY v.path`,
      [since, since],
    ),
    query<Array<{
      person_id: string;
      views: number;
      last_seen: string;
      email: string;
      name: string;
      first_name: string;
      last_name: string;
      public_name: string;
      show_public_name: number;
    }>>(
      `SELECT v.person_id, COUNT(*) AS views, MAX(v.started_at) AS last_seen,
              p.email, p.name, p.first_name, p.last_name, p.public_name, p.show_public_name
       FROM site_visits v
       INNER JOIN people p ON p.id = v.person_id
       WHERE v.started_at >= ? AND v.person_id IS NOT NULL
       GROUP BY v.person_id, p.email, p.name, p.first_name, p.last_name, p.public_name, p.show_public_name`,
      [since],
    ),
  ]);
  const total = totals[0];
  const bounceRow = bounce[0];
  const viewsBySource = new Map(sourceViews.map((row) => [row.source, count(row.views)]));
  const sessionsBySource = new Map(sourceSessions.map((row) => [row.source, count(row.sessions)]));
  const bouncesByPath = new Map(bounces.map((row) => [row.path, count(row.bounces)]));
  return {
    views: count(total?.views),
    visitors: count(total?.visitors),
    sessions: count(total?.sessions),
    newVisitors: count(seen[0]?.new_visitors),
    returningVisitors: count(seen[0]?.returning_visitors),
    bounced: count(bounceRow?.bounced),
    avgMs: time[0]?.avg_ms == null ? null : count(time[0].avg_ms),
    sources: [...new Set([...sessionsBySource.keys(), ...viewsBySource.keys()])].map((source) => ({
      source,
      sessions: sessionsBySource.get(source) || 0,
      views: viewsBySource.get(source) || 0,
    })),
    devices: devices.map((row) => ({ device: row.device, visitors: count(row.visitors) })),
    campaigns: campaigns.map((row) => ({ campaign: row.campaign, sessions: count(row.sessions) })),
    pages: pages.map((row) => ({
      path: row.path,
      title: row.title || row.path,
      views: count(row.views),
      visitors: count(row.visitors),
      entrances: count(row.entrances),
      bounces: bouncesByPath.get(row.path) || 0,
      avgMs: row.avg_ms == null ? null : count(row.avg_ms),
    })),
    visitorsKnown: visitors.map((row) => ({
      id: row.person_id,
      name: displayName({
        firstName: row.first_name || "",
        lastName: row.last_name || "",
        publicName: row.public_name || "",
        showPublicName: Number(row.show_public_name) === 1,
        name: row.name || "",
      }) || row.email,
      email: row.email,
      views: count(row.views),
      lastSeen: row.last_seen,
    })),
  };
}
