import { cache } from "react";
import { activeTheme, getSetting } from "@/lib/data/operations";
import { readSiteContact, readSiteName, type SiteContact } from "@/lib/site-info";
import { applySiteTokens } from "@/lib/site-variables";
import { brandAsset } from "@/lib/theme-brand";

export const loadSiteContact = cache(async (): Promise<SiteContact> => {
  const [address1, address2, legacyAddress, city, state, postal, country, phone, email] = await Promise.all([
    getSetting("site_address_1").catch(() => null),
    getSetting("site_address_2").catch(() => null),
    getSetting("site_address").catch(() => null),
    getSetting("site_city").catch(() => null),
    getSetting("site_state").catch(() => null),
    getSetting("site_postal").catch(() => null),
    getSetting("site_country").catch(() => null),
    getSetting("site_phone").catch(() => null),
    getSetting("site_email").catch(() => null),
  ]);
  return readSiteContact({ address1, address2, address: legacyAddress, city, state, postal, country, phone, email });
});

export const siteTokens = cache(async () => {
  const [theme, name, contact] = await Promise.all([
    activeTheme().catch(() => null),
    getSetting("site_name").catch(() => null),
    loadSiteContact(),
  ]);
  let stored: Record<string, string> = {};
  if (theme?.settings_json) {
    try {
      stored = JSON.parse(theme.settings_json) as Record<string, string>;
    } catch {
      stored = {};
    }
  }
  return {
    siteName: readSiteName(name),
    siteLogo: brandAsset(stored).light || "",
    siteAddress1: contact.address1,
    siteAddress2: contact.address2,
    siteCity: contact.city,
    siteState: contact.state,
    sitePostal: contact.postal,
    siteCountry: contact.country,
    sitePhone: contact.phone,
    siteEmail: contact.email,
  };
});

export async function withSiteTokens(html: string) {
  if (!html.includes("{site") && !html.includes("data-site-logo")) return html;
  return applySiteTokens(html, await siteTokens());
}
