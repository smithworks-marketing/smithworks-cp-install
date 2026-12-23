import { NextResponse } from "next/server";
import { loadPrivacySettings } from "@/lib/data/privacy";
import { PRIVACY_COOKIE, privacyChoiceFromForm, privacyCookieMaxAge, privacyReturnPath, serializePrivacyChoice } from "@/lib/privacy";

function continuePage(path: string) {
  const href = path.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${href}"><title>Privacy</title></head><body><p><a href="${href}">Continue</a></p></body></html>`;
}

export async function POST(request: Request) {
  const form = await request.formData();
  const back = privacyReturnPath(String(form.get("return") || "/"));
  const response = new NextResponse(continuePage(back), { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  const settings = await loadPrivacySettings().catch(() => null);
  if (!settings?.enabled) return NextResponse.redirect(new URL(back, request.url), 303);
  const choice = privacyChoiceFromForm(String(form.get("choice") || ""), {
    preferences: form.has("preferences"),
    analytics: form.has("analytics"),
    marketing: form.has("marketing"),
  });
  response.cookies.set(PRIVACY_COOKIE, serializePrivacyChoice(choice), {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_BASE_URL || "").startsWith("https://"),
    path: "/",
    maxAge: privacyCookieMaxAge(),
  });
  return response;
}
