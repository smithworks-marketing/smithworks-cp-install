import { cookies, headers } from "next/headers";
import { recordVisit, touchVisit } from "@/lib/data/operations";
import { currentPrivacy } from "@/lib/data/privacy";
import { allowStoredRequest } from "@/lib/request-limit";
import { currentPerson } from "@/lib/session";
import { readVisitCookies } from "@/lib/visit-source";

const VISITOR = "swcp_vid";
const SESSION = "swcp_sid";
const VISITOR_MAX_AGE = 180 * 24 * 60 * 60;
const SESSION_MAX_AGE = 30 * 60;

function siteHost(headerList: Headers) {
  const raw = headerList.get("x-forwarded-host") || headerList.get("host") || "";
  return raw.split(",")[0].trim().split(":")[0];
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (process.env.APP_BASE_URL || "").startsWith("https://"),
    path: "/",
    maxAge,
  };
}

export async function POST(request: Request) {
  let body: { path?: string; title?: string; referrer?: string; search?: string; id?: string; ms?: number; clientId?: string } = {};
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const headerList = await headers();
  const address = (headerList.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  if (!(await allowStoredRequest(`visit:${address}`, 120))) return new Response(null, { status: 429 });
  const jar = await cookies();
  const keys = readVisitCookies(jar.get(VISITOR)?.value, jar.get(SESSION)?.value);
  if (body.id) {
    if (keys.sessionKey) await touchVisit({ id: String(body.id), sessionKey: keys.sessionKey, ms: Number(body.ms) }).catch(() => undefined);
    return new Response(null, { status: 204 });
  }
  const privacy = await currentPrivacy().catch(() => null);
  if (!privacy?.allows("analytics")) return new Response(null, { status: 204 });
  const person = await currentPerson().catch(() => null);
  const saved = await recordVisit({
    path: String(body.path || ""),
    title: String(body.title || ""),
    referrer: String(body.referrer || ""),
    search: String(body.search || ""),
    siteHost: siteHost(headerList),
    userAgent: headerList.get("user-agent") || "",
    personId: person?.id ? String(person.id) : "",
    visitorKey: keys.visitorKey,
    sessionKey: keys.sessionKey,
    clientId: String(body.clientId || ""),
  }).catch(() => null);
  if (!saved) return new Response(null, { status: 204 });
  jar.set(VISITOR, saved.visitorKey, cookieOptions(VISITOR_MAX_AGE));
  jar.set(SESSION, `${saved.sessionKey}.${Date.now()}`, cookieOptions(SESSION_MAX_AGE));
  return Response.json({ id: saved.id });
}
