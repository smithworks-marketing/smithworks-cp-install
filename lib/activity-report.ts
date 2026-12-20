import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";

const ACTIVITY_VIEWS = [
  { key: "opened", label: "Opened" },
  { key: "searched", label: "Searched" },
  { key: "printed", label: "Printed" },
  { key: "favorited", label: "Favorited" },
  { key: "signed-in", label: "Signed in" },
] as const;

export type ActivityViewKey = (typeof ACTIVITY_VIEWS)[number]["key"];

export function activityViews(favoritesEnabled: boolean) {
  return ACTIVITY_VIEWS.filter((view) => view.key !== "favorited" || favoritesEnabled);
}

export function activityViewKey(requested: string | undefined, favoritesEnabled: boolean): ActivityViewKey {
  const key = requested === "saved" ? "favorited" : requested || "opened";
  return activityViews(favoritesEnabled).some((view) => view.key === key) ? key as ActivityViewKey : "opened";
}

export function activityHelp(favoritesEnabled: boolean) {
  const events = favoritesEnabled ? "Opened pages, searches, prints, favorites, and sign-ins." : "Opened pages, searches, prints, and sign-ins.";
  return `${events} Site visits still counts visits and time. App Analytics is still the admin log. A print is recorded when someone prints a recipe.`;
}

export async function recordActivity(input: { personId?: string | null; kind: "search" | "sign-in" | "save" | "print"; pageId?: string | null; words?: string; found?: number }) {
  await query(
    "INSERT INTO activity_events (id, at, person_id, kind, page_id, words, found) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [createId(), nowIso(), input.personId || null, input.kind, input.pageId || null, (input.words || "").slice(0, 255), input.found || 0],
  );
}

export function activitySince(range: string | undefined) {
  if (range === "all") return { key: "all", since: "" };
  const days = range === "30" ? 30 : 7;
  return { key: String(days), since: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() };
}

export async function openedReport(since: string, personId: string, includeOwn: boolean) {
  const where = ["started_at <> ''"];
  const params: string[] = [];
  if (since) {
    where.push("started_at >= ?");
    params.push(since);
  }
  if (!includeOwn) {
    where.push("(person_id IS NULL OR person_id <> ?)");
    params.push(personId);
  }
  return query<Array<{ path: string; title: string; n: number }>>(
    `SELECT path, MAX(title) AS title, COUNT(*) AS n FROM site_visits WHERE ${where.join(" AND ")} GROUP BY path ORDER BY n DESC LIMIT 50`,
    params,
  );
}

export async function searchedReport(since: string, personId: string, includeOwn: boolean) {
  const where = ["kind = 'search'"];
  const params: string[] = [];
  if (since) {
    where.push("at >= ?");
    params.push(since);
  }
  if (!includeOwn) {
    where.push("(person_id IS NULL OR person_id <> ?)");
    params.push(personId);
  }
  return query<Array<{ words: string; n: number; misses: number }>>(
    `SELECT words, COUNT(*) AS n, SUM(found = 0) AS misses FROM activity_events WHERE ${where.join(" AND ")} GROUP BY words ORDER BY n DESC LIMIT 50`,
    params,
  );
}

export async function savedReport(since: string, personId: string, includeOwn: boolean) {
  const where = ["p.status <> 'archived'"];
  const params: string[] = [];
  if (since) {
    where.push("f.created_at >= ?");
    params.push(since);
  }
  if (!includeOwn) {
    where.push("f.person_id <> ?");
    params.push(personId);
  }
  return query<Array<{ title: string; slug: string; name: string; email: string }>>(
    `SELECT COALESCE(NULLIF(p.published_title, ''), p.title) AS title, p.slug, people.name, people.email
     FROM page_favorites f
     JOIN pages p ON p.id = f.page_id
     JOIN people ON people.id = f.person_id
     WHERE ${where.join(" AND ")}
     ORDER BY f.created_at DESC LIMIT 50`,
    params,
  );
}

export async function printedReport(since: string, personId: string, includeOwn: boolean) {
  const where = ["kind = 'print'"];
  const params: string[] = [];
  if (since) {
    where.push("at >= ?");
    params.push(since);
  }
  if (!includeOwn) {
    where.push("(person_id IS NULL OR person_id <> ?)");
    params.push(personId);
  }
  return query<Array<{ title: string; slug: string; n: number }>>(
    `SELECT COALESCE(pages.title, '') AS title, COALESCE(pages.slug, '') AS slug, COUNT(*) AS n
     FROM activity_events
     LEFT JOIN pages ON pages.id = activity_events.page_id
     WHERE ${where.join(" AND ")}
     GROUP BY activity_events.page_id, pages.title, pages.slug
     ORDER BY n DESC LIMIT 50`,
    params,
  );
}

export async function signedInReport(since: string, personId: string, includeOwn: boolean) {
  const where = ["kind = 'sign-in'"];
  const params: string[] = [];
  if (since) {
    where.push("at >= ?");
    params.push(since);
  }
  if (!includeOwn) {
    where.push("person_id <> ?");
    params.push(personId);
  }
  return query<Array<{ name: string; email: string; n: number; last_at: string }>>(
    `SELECT people.name, people.email, COUNT(*) AS n, MAX(activity_events.at) AS last_at
     FROM activity_events
     JOIN people ON people.id = activity_events.person_id
     WHERE ${where.join(" AND ")}
     GROUP BY activity_events.person_id, people.name, people.email
     ORDER BY last_at DESC LIMIT 50`,
    params,
  );
}
