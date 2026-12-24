import { cookies, headers } from "next/headers";
import { currentPerson } from "@/lib/session";
import { getSetting, recordAudit, setSetting } from "@/lib/data/operations";
import {
  applyPrivacyCategories,
  privacyAllows,
  privacyNoticeOpen,
  privacySelection,
  privacyUrl,
  readPrivacyChoice,
  readPrivacySettings,
  clipPrivacyText,
  PRIVACY_COOKIE,
  PRIVACY_DEFAULT_HEADING,
  PRIVACY_DEFAULT_MESSAGE,
  type PrivacyCategory,
  type PrivacySettings,
} from "@/lib/privacy";

export async function loadPrivacySettings() {
  return readPrivacySettings(await getSetting("privacy"));
}

export async function savePrivacySettings(input: { actorId: string; settings: PrivacySettings }) {
  const settings: PrivacySettings = {
    enabled: input.settings.enabled,
    stance: input.settings.stance === "choice" ? "choice" : "notice",
    heading: clipPrivacyText(input.settings.heading, 120) || PRIVACY_DEFAULT_HEADING,
    message: clipPrivacyText(input.settings.message, 2000) || PRIVACY_DEFAULT_MESSAGE,
    policyUrl: privacyUrl(input.settings.policyUrl, false),
    requestUrl: privacyUrl(input.settings.requestUrl, true),
    headerCategory: input.settings.headerCategory,
    footerCategory: input.settings.footerCategory,
  };
  await setSetting("privacy", JSON.stringify(settings));
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({
    actorId: input.actorId,
    action: "privacy.save",
    targetType: "site",
    targetId: "privacy",
    result: "ok",
    detail: { enabled: settings.enabled, stance: settings.stance, headerCategory: settings.headerCategory, footerCategory: settings.footerCategory },
  });
}

export async function currentPrivacy() {
  const settings = await loadPrivacySettings();
  const jar = await cookies();
  const headerList = await headers();
  const choice = readPrivacyChoice(jar.get(PRIVACY_COOKIE)?.value);
  const gpc = headerList.get("sec-gpc") === "1";
  const signedIn = Boolean(await currentPerson().catch(() => null));
  const selection = privacySelection({ stance: settings.stance, choice: signedIn ? { kind: "accept", preferences: true, analytics: true, marketing: true } : choice, gpc });
  return {
    settings,
    choice,
    gpc,
    signedIn,
    selection,
    pathname: headerList.get("x-pathname") || "/",
    search: headerList.get("x-search") || "",
    allows(category: PrivacyCategory) {
      return privacyAllows({ enabled: settings.enabled, stance: settings.stance, choice, gpc, signedIn, category });
    },
    open: privacyNoticeOpen({ enabled: settings.enabled, signedIn, choice }),
  };
}

export async function gatePrintedScripts<T extends { header: string; footer: string }>(printed: T) {
  try {
    const privacy = await currentPrivacy();
    if (!privacy.settings.enabled) return printed;
    return applyPrivacyCategories(printed, privacy.settings.headerCategory, privacy.settings.footerCategory, (category) => privacy.allows(category));
  } catch {
    return printed;
  }
}
