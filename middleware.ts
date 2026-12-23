import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { databaseConfigured } from "@/lib/database-config";
import { aliasRedirect } from "@/lib/data/alias-redirect";
import { RESERVED_PAGE_SLUGS } from "@/lib/page-slug";
import { firstRunQuery, setupRedirect, siteHasStaff } from "@/lib/setup";

export const runtime = "nodejs";

function contentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    "img-src 'self' data: blob: https://www.google-analytics.com",
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' 'nonce-${nonce}' https://www.googletagmanager.com`,
    "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com",
    "font-src 'self'",
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://www.googletagmanager.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export async function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-search", request.nextUrl.search);
  requestHeaders.set("Content-Security-Policy", policy);

  if (request.nextUrl.pathname !== "/update-in-progress") {
    try {
      if (fs.existsSync(path.join(process.cwd(), "var", "core-update"))) {
        const destination = request.nextUrl.clone();
        destination.pathname = "/update-in-progress";
        destination.search = "";
        const response = NextResponse.redirect(destination);
        response.headers.set("Content-Security-Policy", policy);
        return withTransport(response, request);
      }
    } catch {
      // The splash is off when the flag cannot be read.
    }
  }

  let installed = false;
  try {
    if (databaseConfigured()) installed = await siteHasStaff();
  } catch {
    installed = false;
  }
  if (!installed) requestHeaders.set("x-first-run", "1");
  const setup = setupRedirect(request.nextUrl.pathname, installed);
  if (setup) {
    const destination = request.nextUrl.clone();
    destination.pathname = setup;
    destination.search = installed ? "" : firstRunQuery(request.nextUrl.pathname, request.nextUrl.searchParams);
    const response = NextResponse.redirect(destination);
    response.headers.set("Content-Security-Policy", policy);
    return withTransport(withSetupCookie(response, request, installed), request);
  }

  const alias = await lookupAlias(request.nextUrl.pathname);
  if (alias) {
    const response = alias.location.startsWith("http")
      ? NextResponse.redirect(alias.location, alias.status)
      : NextResponse.redirect(internalAliasUrl(request, alias.location), alias.status);
    response.headers.set("Content-Security-Policy", policy);
    return withTransport(withSetupCookie(response, request, installed), request);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return withTransport(withSetupCookie(response, request, installed), request);
}

function withTransport(response: NextResponse, request: NextRequest) {
  const proto = (request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "")).split(",")[0].trim();
  if (proto === "https" || (process.env.APP_BASE_URL || "").startsWith("https://")) {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return response;
}

function withSetupCookie(response: NextResponse, request: NextRequest, installed: boolean) {
  if (installed) {
    if (request.cookies.get("sw-setup")) response.cookies.set("sw-setup", "", { path: "/", maxAge: 0 });
    return response;
  }
  response.cookies.set("sw-setup", "1", { path: "/", sameSite: "lax" });
  return response;
}

function internalAliasUrl(request: NextRequest, pathname: string) {
  const destination = request.nextUrl.clone();
  destination.pathname = pathname;
  return destination;
}

async function lookupAlias(pathname: string) {
  if (pathname !== "/") {
    const match = pathname.match(/^\/([^/]+)$/);
    if (!match || RESERVED_PAGE_SLUGS.has(match[1])) return null;
  }
  try {
    return await aliasRedirect(pathname);
  } catch {
    return null;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
