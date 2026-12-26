import { NextResponse } from "next/server";

export function publicOrigin(request: Request) {
  const forwarded = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").split(",")[0].trim();
  const proto = (request.headers.get("x-forwarded-proto") || "https").split(",")[0].trim();
  if (forwarded && !forwarded.startsWith("0.0.0.0") && !forwarded.startsWith("127.0.0.1")) return `${proto}://${forwarded}`;
  const base = process.env.APP_BASE_URL || "";
  if (base.startsWith("http")) return base.replace(/\/$/, "");
  return new URL(request.url).origin;
}

export function requestHost(request: Request) {
  return (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").split(",")[0].trim();
}

export function redirectTo(request: Request, path: string) {
  return NextResponse.redirect(`${publicOrigin(request)}${path}`, 303);
}
