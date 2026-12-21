export const DEFAULT_SITE_NAME = "Smithworks CP";
export const DEFAULT_SITE_DESCRIPTION = "Customer portal";

export function readSiteName(value: string | null | undefined) {
  const name = String(value || "").replace(/\s+/g, " ").trim();
  if (!name || name.length > 80) return DEFAULT_SITE_NAME;
  return name;
}

export function readSiteDescription(value: string | null | undefined) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text || text.length > 160) return DEFAULT_SITE_DESCRIPTION;
  return text;
}

export type SiteContact = {
  address1: string;
  address2: string;
  city: string;
  state: string;
  postal: string;
  country: string;
  phone: string;
  email: string;
};

function readLine(value: string | null | undefined, max: number) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function readSiteContact(input: { [key in keyof SiteContact]?: string | null } & { address?: string | null } | null | undefined): SiteContact {
  let address1 = readLine(input?.address1, 120);
  let address2 = readLine(input?.address2, 120);
  if (!address1 && !address2 && input?.address) {
    const lines = String(input.address).replace(/\r\n/g, "\n").split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).filter(Boolean);
    address1 = readLine(lines[0], 120);
    address2 = readLine(lines.slice(1).join(", "), 120);
  }
  return {
    address1,
    address2,
    city: readLine(input?.city, 80),
    state: readLine(input?.state, 80),
    postal: readLine(input?.postal, 20),
    country: readLine(input?.country, 80),
    phone: readLine(input?.phone, 40),
    email: readLine(input?.email, 120).toLowerCase(),
  };
}

export function siteContactError(contact: SiteContact) {
  if (!contact.address1) return "Enter address 1.";
  if (!contact.city) return "Enter a city.";
  if (!contact.state) return "Enter a state.";
  if (!contact.postal) return "Enter a postal code.";
  if (!contact.country) return "Enter a country.";
  if (!contact.phone || !/\d/.test(contact.phone)) return "Enter a phone number.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email)) return "Enter an email address.";
  return "";
}

export function siteContactReady(contact: SiteContact) {
  return siteContactError(contact) === "";
}
