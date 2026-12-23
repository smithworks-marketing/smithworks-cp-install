import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeResendCode, loadResendConfig, storeResendConfig } from "@/lib/data/resend";
import { assertExtensionSet } from "@/lib/extension-state";
import { readResendOauthCookie, resendOauthCookie, resendSiteBase, resendTokenExpiry } from "@/lib/resend-oauth";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

function back(message = "") {
  const base = resendSiteBase();
  const target = message ? `${base}/admin/extensions/resend?error=${encodeURIComponent(message)}` : `${base}/admin/extensions/resend`;
  const response = NextResponse.redirect(target);
  response.cookies.set(resendOauthCookie, "", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 0 });
  return response;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const failed = url.searchParams.get("error");
  if (failed) return back(failed === "access_denied" ? "Resend did not approve the sign-in." : "Resend could not finish the sign-in.");
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state) return back("Resend did not finish the sign-in.");
  const { person } = await requireStaff();
  try {
    await assertExtensionSet(person.id, "resend", "configure");
    const jar = await cookies();
    const pending = readResendOauthCookie(jar.get(resendOauthCookie)?.value);
    if (!pending || pending.state !== state) return back("That sign-in did not match this browser. Connect again.");
    const token = await exchangeResendCode(code, pending.verifier);
    const current = await loadResendConfig();
    await storeResendConfig({
      actorId: person.id,
      action: "resend.connect",
      config: {
        ...current,
        accessToken: token.accessToken,
        refreshToken: token.refreshToken,
        tokenExpiresAt: resendTokenExpiry(token.expiresIn),
        grantedScope: token.scope,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resend could not finish the sign-in.";
    return back(message);
  }
  return back();
}
