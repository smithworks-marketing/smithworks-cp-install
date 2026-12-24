"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { OperationError, authenticate } from "@/lib/data/operations";
import { submitAccountRequest, submitRecovery } from "@/lib/login-access";
import { recordActivity } from "@/lib/activity-report";
import { allowStoredLoginAttempt, clearStoredLoginFailures, recordStoredLoginFailure } from "@/lib/login-limit";
import { loginUsesSignedInHome, signedInLandingPath } from "@/lib/role-home";
import { issueSession, safeReturn, sessionCookie, sessionCookieOptions } from "@/lib/session";

async function loginAddress() {
  const jar = await headers();
  return (jar.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
}

export async function loginAction(form: FormData) {
  const email = String(form.get("email") || "");
  const password = String(form.get("password") || "");
  const returnTo = safeReturn(String(form.get("returnTo") || "/dashboard"));
  const address = await loginAddress();
  if (!(await allowStoredLoginAttempt(email, address))) redirect(`/login?error=1&returnTo=${encodeURIComponent(returnTo)}`);
  const personId = await authenticate(email, password);
  if (!personId) {
    await recordStoredLoginFailure(email, address);
    redirect(`/login?error=1&returnTo=${encodeURIComponent(returnTo)}`);
  }
  await clearStoredLoginFailures(email);
  const jar = await cookies();
  jar.set(sessionCookie, await issueSession(personId), sessionCookieOptions());
  await recordActivity({ personId, kind: "sign-in" }).catch(() => undefined);
  redirect(loginUsesSignedInHome(returnTo) ? await signedInLandingPath(personId) : returnTo);
}

export async function recoverAction(form: FormData) {
  try {
    await submitRecovery(String(form.get("email") || ""));
  } catch (error) {
    if (error instanceof OperationError && error.message.includes("turned off")) redirect("/login?error=off");
    if (error instanceof OperationError) redirect(`/login?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/login?notice=recovery");
}

export async function requestAccountAction(form: FormData) {
  try {
    await submitAccountRequest({
      name: String(form.get("name") || ""),
      email: String(form.get("email") || ""),
      note: String(form.get("note") || ""),
    });
  } catch (error) {
    if (error instanceof OperationError && error.message.includes("turned off")) redirect("/login?error=off");
    if (error instanceof OperationError) redirect(`/login?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/login?notice=request");
}
