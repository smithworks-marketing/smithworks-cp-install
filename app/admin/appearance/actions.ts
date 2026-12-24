"use server";

import { redirect } from "next/navigation";
import { recordAudit, setSetting } from "@/lib/data/operations";
import { cleanHtml } from "@/lib/html";
import { footerContent } from "@/lib/footer-module";
import { headerContent } from "@/lib/header-module";
import { loginContent } from "@/lib/login-module";
import { customHeightSaveError } from "@/lib/hero";
import { readPageDocument } from "@/lib/page-instances";
import { couldNotLoadPage, couldNotLoadPayload, notFoundPayload } from "@/lib/system-pages";
import { tryAgainFromForm } from "@/lib/try-again";
import { requireStaff } from "@/lib/session";

function text(form: FormData, name: string) {
  return String(form.get(name) || "").trim();
}

export async function saveChromeAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change the header or the footer.");
  const kind = text(form, "kind") === "footer" ? "footer" : "header";
  const key = kind === "header" ? "chrome_header" : "chrome_footer";
  if (kind === "header") {
    let parsed: unknown = {};
    try { parsed = JSON.parse(String(form.get("headerJson") || "{}")); } catch { parsed = {}; }
    const heightError = customHeightSaveError(parsed);
    if (heightError) redirect(`/admin/appearance/header?error=${encodeURIComponent(heightError)}`);
    await setSetting(key, JSON.stringify(headerContent(parsed)));
  } else {
    let parsed: unknown = {};
    try { parsed = JSON.parse(String(form.get("footerJson") || "{}")); } catch { parsed = {}; }
    const heightError = customHeightSaveError(parsed);
    if (heightError) redirect(`/admin/appearance/footer?error=${encodeURIComponent(heightError)}`);
    await setSetting(key, JSON.stringify(footerContent(parsed)));
  }
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId: person.id, action: "chrome.save", targetType: "setting", targetId: key, result: "ok" });
  redirect(`/admin/appearance/${kind}`);
}

export async function saveLoginAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change the sign-in page.");
  let parsed: unknown = {};
  try { parsed = JSON.parse(String(form.get("loginJson") || "{}")); } catch { parsed = {}; }
  const heightError = customHeightSaveError(parsed);
  if (heightError) redirect(`/admin/appearance/login?error=${encodeURIComponent(heightError)}`);
  await setSetting("login_module", JSON.stringify(loginContent(parsed)));
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId: person.id, action: "login.save", targetType: "setting", targetId: "login_module", result: "ok" });
  redirect("/admin/appearance/login");
}

export async function saveNotFoundAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change the 404 page.");
  const title = text(form, "title").replace(/<[^>]*>/g, "").slice(0, 255) || "Page not found";
  const raw = String(form.get("instancesJson") || "");
  const heightError = customHeightSaveError(raw);
  if (heightError) redirect(`/admin/analytics/not-found?tab=page&error=${encodeURIComponent(heightError)}`);
  const document = readPageDocument(raw);
  if (!document) throw new Error("That page could not be saved.");
  for (const instance of document.instances) {
    if (instance.module !== "rich-text") continue;
    instance.settings = { ...instance.settings, text: cleanHtml(String(instance.settings.text || "")) };
  }
  await setSetting("not_found_page", notFoundPayload(title, document));
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId: person.id, action: "notfound.save", targetType: "setting", targetId: "not_found_page", result: "ok" });
  redirect("/admin/analytics/not-found?tab=page");
}

export async function saveCouldNotLoadAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change the page people see when a screen fails to load.");
  const title = text(form, "title").replace(/<[^>]*>/g, "").slice(0, 255) || couldNotLoadPage(null).title;
  const raw = String(form.get("instancesJson") || "");
  const heightError = customHeightSaveError(raw);
  if (heightError) redirect(`/admin/appearance/could-not-load?error=${encodeURIComponent(heightError)}`);
  const document = readPageDocument(raw);
  if (!document) throw new Error("That page could not be saved.");
  for (const instance of document.instances) {
    if (instance.module !== "rich-text") continue;
    instance.settings = { ...instance.settings, text: cleanHtml(String(instance.settings.text || "")) };
  }
  await setSetting("could_not_load_page", couldNotLoadPayload(title, document, tryAgainFromForm(form)));
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId: person.id, action: "errorpage.save", targetType: "setting", targetId: "could_not_load_page", result: "ok" });
  redirect("/admin/appearance/could-not-load");
}
