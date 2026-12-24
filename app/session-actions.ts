"use server";

import { cookies } from "next/headers";
import { sessionCookie, sessionCookieOptions } from "@/lib/session";
import { refreshSessionToken } from "@/lib/session-token";

export async function refreshSessionAction() {
  const jar = await cookies();
  const current = jar.get(sessionCookie)?.value;
  let next: string | null = null;
  try {
    next = refreshSessionToken(current);
  } catch {
    return;
  }
  if (next === "") jar.set(sessionCookie, "", { ...sessionCookieOptions(), maxAge: 0 });
  else if (next) jar.set(sessionCookie, next, sessionCookieOptions());
}
