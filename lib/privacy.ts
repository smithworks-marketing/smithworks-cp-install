export const PRIVACY_COOKIE = "swcp_privacy";
export const PRIVACY_DEFAULT_HEADING = "Your privacy";
export const PRIVACY_DEFAULT_MESSAGE = "This site uses a necessary cookie to keep you signed in and to remember this choice. Optional cookies and scripts can remember a preference, measure visits, or support advertising.";

export const PRIVACY_CATEGORIES = ["necessary", "preferences", "analytics", "marketing"] as const;
export type PrivacyCategory = (typeof PRIVACY_CATEGORIES)[number];
export type PrivacyStance = "notice" | "choice";
export type PrivacyChoiceKind = "accept" | "necessary" | "custom";

export type PrivacyChoice = {
  kind: PrivacyChoiceKind;
  preferences: boolean;
  analytics: boolean;
  marketing: boolean;
};

export type PrivacySettings = {
  enabled: boolean;
  stance: PrivacyStance;
  heading: string;
  message: string;
  policyUrl: string;
  requestUrl: string;
  headerCategory: PrivacyCategory;
  footerCategory: PrivacyCategory;
};

export type PrivacySelection = {
  preferences: boolean;
  analytics: boolean;
  marketing: boolean;
};

const COOKIE_DAYS = 180;

export function privacyCookieMaxAge() {
  return COOKIE_DAYS * 24 * 60 * 60;
}

export function privacyCategory(value: string): PrivacyCategory {
  return value === "necessary" || value === "preferences" || value === "analytics" || value === "marketing" ? value : "analytics";
}

export function privacyStance(value: string): PrivacyStance {
  return value === "choice" ? "choice" : "notice";
}

export function privacyDefaults(): PrivacySettings {
  return {
    enabled: false,
    stance: "notice",
    heading: PRIVACY_DEFAULT_HEADING,
    message: PRIVACY_DEFAULT_MESSAGE,
    policyUrl: "",
    requestUrl: "",
    headerCategory: "analytics",
    footerCategory: "analytics",
  };
}

export function clipPrivacyText(value: string, limit: number) {
  return value.replace(/\s+/g, " ").trim().slice(0, limit);
}

export function privacyUrl(value: string, mailto: boolean) {
  const text = value.trim().slice(0, 500);
  if (!text) return "";
  if (mailto && text.toLowerCase().startsWith("mailto:")) {
    if (!/^mailto:[^\s<>]+$/i.test(text)) throw new Error("The request link has to be an email address or a web address.");
    return text;
  }
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new Error(mailto ? "The request link has to be an email address or a web address." : "The policy link has to be a web address.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(mailto ? "The request link has to be an email address or a web address." : "The policy link has to be a web address.");
  }
  return url.toString();
}

export function readPrivacySettings(raw: string | null): PrivacySettings {
  const base = privacyDefaults();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<PrivacySettings>;
    return {
      enabled: parsed.enabled === true,
      stance: privacyStance(String(parsed.stance || "")),
      heading: clipPrivacyText(String(parsed.heading || base.heading), 120) || base.heading,
      message: clipPrivacyText(String(parsed.message || base.message), 2000) || base.message,
      policyUrl: String(parsed.policyUrl || ""),
      requestUrl: String(parsed.requestUrl || ""),
      headerCategory: privacyCategory(String(parsed.headerCategory || "")),
      footerCategory: privacyCategory(String(parsed.footerCategory || "")),
    };
  } catch {
    return base;
  }
}

export function serializePrivacyChoice(choice: PrivacyChoice) {
  const bit = (value: boolean) => value ? "1" : "0";
  return `1.${choice.kind}.${bit(choice.preferences)}.${bit(choice.analytics)}.${bit(choice.marketing)}`;
}

export function readPrivacyChoice(raw: string | undefined): PrivacyChoice | null {
  let text = String(raw || "");
  try {
    text = decodeURIComponent(text);
  } catch {
    return null;
  }
  text = text.replaceAll("|", ".");
  const parts = text.split(".");
  if (parts.length !== 5 || parts[0] !== "1") return null;
  if (parts[1] !== "accept" && parts[1] !== "necessary" && parts[1] !== "custom") return null;
  const bit = (value: string) => value === "1" ? true : value === "0" ? false : null;
  const preferences = bit(parts[2]);
  const analytics = bit(parts[3]);
  const marketing = bit(parts[4]);
  if (preferences === null || analytics === null || marketing === null) return null;
  return { kind: parts[1], preferences, analytics, marketing };
}

export function privacyChoiceFromForm(choice: string, flags: { preferences: boolean; analytics: boolean; marketing: boolean }): PrivacyChoice {
  if (choice === "necessary") return { kind: "necessary", preferences: false, analytics: false, marketing: false };
  if (choice === "custom") return { kind: "custom", ...flags };
  return { kind: "accept", preferences: true, analytics: true, marketing: true };
}

export function privacySelection(input: { stance: PrivacyStance; choice: PrivacyChoice | null; gpc: boolean }): PrivacySelection {
  if (!input.choice) {
    if (input.stance === "choice") return { preferences: false, analytics: false, marketing: false };
    return { preferences: true, analytics: true, marketing: !input.gpc };
  }
  if (input.choice.kind === "necessary") return { preferences: false, analytics: false, marketing: false };
  if (input.choice.kind === "accept") return { preferences: true, analytics: true, marketing: !input.gpc };
  return {
    preferences: input.choice.preferences,
    analytics: input.choice.analytics,
    marketing: input.choice.marketing,
  };
}

export function privacyAccepted(choice: PrivacyChoice | null) {
  return choice?.kind === "accept";
}

export function privacyAllows(input: { enabled: boolean; stance: PrivacyStance; choice: PrivacyChoice | null; gpc: boolean; signedIn?: boolean; category: PrivacyCategory }) {
  if (!input.enabled || input.category === "necessary") return true;
  if (input.signedIn) return privacySelection({ stance: input.stance, choice: { kind: "accept", preferences: true, analytics: true, marketing: true }, gpc: input.gpc })[input.category];
  return privacySelection(input)[input.category];
}

export function privacyNoticeOpen(input: { enabled: boolean; signedIn: boolean; choice: PrivacyChoice | null }) {
  return input.enabled && !input.signedIn && !privacyAccepted(input.choice);
}

export function privacyReturnPath(value: string) {
  const text = value.trim().slice(0, 500);
  if (!text.startsWith("/") || text.startsWith("//") || text.includes("\\") || text.includes("\n") || text.includes("\r") || text.includes("\"") || text.includes("<") || text.includes(">")) return "/";
  const noHash = text.split("#")[0];
  const [path, query = ""] = noHash.split("?");
  if (!path.startsWith("/") || path.startsWith("//")) return "/";
  const params = new URLSearchParams(query);
  params.delete("privacy");
  const next = params.toString();
  return next ? `${path}?${next}` : path;
}

export function privacyChoicesHref(pathname: string, search: string) {
  const path = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/";
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  params.set("privacy", "choices");
  return `${path}?${params.toString()}`;
}

export function privacyAsked(search: string) {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("privacy") === "choices";
}

export function applyPrivacyCategories<T extends { header: string; footer: string }>(printed: T, headerCategory: PrivacyCategory, footerCategory: PrivacyCategory, allows: (category: PrivacyCategory) => boolean) {
  return {
    ...printed,
    header: allows(headerCategory) ? printed.header : "",
    footer: allows(footerCategory) ? printed.footer : "",
  };
}
