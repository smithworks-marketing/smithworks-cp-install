export const SITE_VARIABLES = [
  { id: "siteName", label: "Site name" },
  { id: "siteLogo", label: "Site logo" },
  { id: "siteAddress1", label: "Address 1" },
  { id: "siteAddress2", label: "Address 2" },
  { id: "siteCity", label: "City" },
  { id: "siteState", label: "State" },
  { id: "sitePostal", label: "Postal code" },
  { id: "siteCountry", label: "Country" },
  { id: "sitePhone", label: "Phone" },
  { id: "siteEmail", label: "Email" },
] as const;

const SITE_TEXT_KEYS = ["siteName", "siteAddress1", "siteAddress2", "siteCity", "siteState", "sitePostal", "siteCountry", "sitePhone", "siteEmail"] as const;

export type SiteTextKey = (typeof SITE_TEXT_KEYS)[number];

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function siteLogoImage(src: string) {
  const source = src.trim() || "{siteLogo}";
  return `<img src="${escapeHtml(source)}" alt="{siteName}" data-site-logo="1" style="display:block;max-width:180px;height:auto;border:0;">`;
}

export function applySiteTokens(html: string, tokens: Partial<Record<SiteTextKey | "siteLogo", string>>) {
  let next = html;
  if (tokens.siteLogo !== undefined) {
    const logo = escapeHtml(tokens.siteLogo);
    next = next.replace(/<img\b[^>]*\bdata-site-logo="1"[^>]*>/gi, (tag) => {
      if (!logo) return "";
      if (/\ssrc="/i.test(tag)) return tag.replace(/\ssrc="[^"]*"/i, ` src="${logo}"`);
      return tag.replace(/<img\b/i, `<img src="${logo}"`);
    });
    next = next.replace(/\{siteLogo\}/g, logo);
  }
  for (const key of SITE_TEXT_KEYS) {
    const value = tokens[key];
    if (value === undefined) continue;
    next = next.replaceAll(`{${key}}`, escapeHtml(value).replace(/\n/g, "<br>"));
  }
  return next;
}

export function absoluteEmailUrls(html: string, origin: string) {
  const base = origin.replace(/\/$/, "");
  if (!base) return html;
  return html.replace(/(\s(?:src|href)=")(\/[^"]*)"/g, `$1${base}$2"`);
}
