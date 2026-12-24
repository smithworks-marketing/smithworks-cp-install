import { extensionAllows, extensionSetRole, type AccessSet, type ExtensionAccessMap } from "@/lib/extension-access";
import { extraDestinations } from "@/lib/hooks/destinations";

export type Destination = { group: string; label: string; href: string; summary: string; any: string[]; extensionId: string; access?: { set: AccessSet } };
export type Section = { group: string; label: string; href: string };

export const SECTIONS: Section[] = [
  { group: "Content", label: "Content", href: "/admin/content" },
  { group: "CRM", label: "Contacts", href: "/admin/crm" },
  { group: "People & Access", label: "People", href: "/admin/people" },
  { group: "Appearance", label: "Appearance", href: "/admin/appearance" },
  { group: "Analytics", label: "Analytics", href: "/admin/analytics" },
  { group: "Settings & Operations", label: "Settings", href: "/admin/settings" },
];

export const DESTINATIONS: Destination[] = [
  { group: "Content", label: "Pages", href: "/admin/pages", summary: "Create a page, save a draft, and publish it. Types sets the address pattern.", any: ["pages.draft", "pages.publish", "pages.author"], extensionId: "pages" },
  { group: "Content", label: "Emails", href: "/admin/emails", summary: "Edit the emails automation can send, plus the header and footer they share.", any: ["pages.draft", "pages.publish"], extensionId: "notifications" },
  { group: "Content", label: "Subscriptions", href: "/admin/subscriptions", summary: "Add the kinds of email a person can turn off. Resend has to be ready. Mail the site has to send stays on.", any: ["pages.draft", "pages.publish"], extensionId: "notifications" },
  { group: "Content", label: "Dashboards", href: "/admin/dashboards", summary: "Place panels on a dashboard, save a draft, and publish it.", any: ["dashboards.edit"], extensionId: "dashboards" },
  { group: "Content", label: "Announcements", href: "/admin/announcements", summary: "Search notices, edit one, and choose when the banner shows it.", any: ["pages.draft", "pages.publish"], extensionId: "pages" },
  { group: "Content", label: "Forms", href: "/admin/forms", summary: "Build a form, search the list, and read submissions. Choose the emails a submission can send.", any: ["pages.draft", "pages.publish"], extensionId: "forms" },
  { group: "Content", label: "Templates", href: "/admin/templates", summary: "Create a template and edit the modules a new page copies.", any: ["pages.draft", "pages.publish"], extensionId: "pages" },
  { group: "Content", label: "Modules", href: "/admin/modules", summary: "Set the site default for a page module or an email module. The two lists stay separate.", any: ["pages.draft", "pages.publish"], extensionId: "pages" },
  { group: "Content", label: "Panels", href: "/admin/panels", summary: "Set the default for each dashboard panel, and create a custom panel.", any: ["dashboards.edit"], extensionId: "dashboards" },
  { group: "Content", label: "Menus", href: "/admin/menu", summary: "Manage the menus and their links, then choose one in the header.", any: ["pages.draft", "pages.publish"], extensionId: "pages" },
  { group: "Content", label: "Data tables", href: "/admin/tables", summary: "Create a table of records for the current organization.", any: ["pages.draft"], extensionId: "data-tables" },
  { group: "Content", label: "Files", href: "/admin/files", summary: "Upload a JPG, PNG, WebP, SVG, or PDF, up to 20 MB.", any: ["files.manage"], extensionId: "files" },
  { group: "CRM", label: "Contacts", href: "/admin/crm", summary: "Search contacts, open a record, and see pages and emails.", any: [], extensionId: "crm", access: { set: "use" } },
  { group: "CRM", label: "Lists", href: "/admin/crm/lists", summary: "Group contacts into lists.", any: [], extensionId: "crm", access: { set: "use" } },
  { group: "CRM", label: "Properties", href: "/admin/properties", summary: "Set the contact fields a form can fill, including the field type and custom fields.", any: ["pages.draft", "pages.publish"], extensionId: "forms" },
  { group: "People & Access", label: "User Accounts", href: "/admin/people/list", summary: "Search accounts and see each one's organization, teams, and invite status.", any: ["people.manage", "operators.manage"], extensionId: "people" },
  { group: "People & Access", label: "Organizations", href: "/admin/organizations", summary: "Create an organization, switch to it, or archive it. An organization is an optional bucket of people.", any: ["operators.manage"], extensionId: "companies" },
  { group: "People & Access", label: "Email sending", href: "/admin/organizations/sending", summary: "Set the domain a paid organization sends from. Staff can set it up before the organization is paid.", any: ["people.manage", "operators.manage"], extensionId: "companies" },
  { group: "People & Access", label: "HubSpot", href: "/admin/hubspot/organizations", summary: "Connect an organization to its HubSpot portal.", any: ["people.manage", "operators.manage"], extensionId: "hubspot" },
  { group: "People & Access", label: "Teams", href: "/admin/groups", summary: "A team is for page and menu access. Its role is separate.", any: ["presets.assign", "operators.manage"], extensionId: "permissions" },
  { group: "People & Access", label: "Permissions", href: "/admin/people/permissions", summary: "See what each role can do, and the default for who can see contacts.", any: ["people.manage", "operators.manage"], extensionId: "people" },
  { group: "Appearance", label: "Theme", href: "/admin/theme", summary: "Set the logo, colors, type, and which theme is active.", any: ["install.settings"], extensionId: "themes" },
  { group: "Appearance", label: "Header", href: "/admin/appearance/header", summary: "Choose the header logo, its link, the menu, and whether the announcement prints.", any: ["install.settings"], extensionId: "themes" },
  { group: "Appearance", label: "Footer", href: "/admin/appearance/footer", summary: "The public footer: the theme icon, the copyright line, a menu, and the Smithworks credit.", any: ["install.settings"], extensionId: "themes" },
  { group: "Appearance", label: "Login", href: "/admin/appearance/login", summary: "Set the sign-in heading, width, spacing, and colors.", any: ["install.settings"], extensionId: "themes" },
  { group: "Appearance", label: "Unsubscribe", href: "/admin/appearance/unsubscribe", summary: "Style the page an unsubscribe link opens.", any: ["install.settings"], extensionId: "themes" },
  { group: "Appearance", label: "Page not found", href: "/admin/appearance/not-found", summary: "Edit the page people see when an address has no published page. The missed-address report stays on Analytics.", any: ["install.settings"], extensionId: "themes" },
  { group: "Appearance", label: "Page could not load", href: "/admin/appearance/could-not-load", summary: "Edit the page people see when a screen fails to load. Show Try again, Button text, Button alignment, and Button style set that button.", any: ["install.settings"], extensionId: "themes" },
  { group: "Analytics", label: "Site visits", href: "/admin/analytics/visits", summary: "See visits, sources, pages, bounce rate, and time on page.", any: ["pages.publish", "install.settings", "operators.manage"], extensionId: "pages" },
  { group: "Analytics", label: "Activity", href: "/admin/analytics/activity", summary: "See which pages were opened, searched, and printed, and who signed in. Favorited appears when Favorites is on.", any: ["pages.publish", "install.settings", "operators.manage"], extensionId: "activity" },
  { group: "Analytics", label: "Email", href: "/admin/analytics/email", summary: "See sent, opens, clicks, delivery, bounces, and unsubscribes for each email.", any: ["pages.publish", "install.settings", "operators.manage"], extensionId: "notifications" },
  { group: "Analytics", label: "App Analytics", href: "/admin/audit", summary: "Read the log of admin actions.", any: ["operators.manage", "install.settings"], extensionId: "audit" },
  { group: "Analytics", label: "Page not found", href: "/admin/analytics/not-found", summary: "See addresses that missed, send one to a page, and edit the page people see.", any: ["pages.draft", "pages.publish", "install.settings"], extensionId: "themes" },
  { group: "Analytics", label: "Missing Descriptions", href: "/admin/analytics/meta-descriptions", summary: "Pages with no meta description or summary text. Choose a summary from the page. Generate is added when AI - Meta Descriptions can be used.", any: ["pages.draft", "pages.publish", "install.settings"], extensionId: "pages" },
  { group: "Settings & Operations", label: "Site information", href: "/admin/settings/site", summary: "Set the site name, the address, the phone, the email, the site admin, and the timezone.", any: ["install.settings"], extensionId: "admin" },
  { group: "Settings & Operations", label: "Privacy", href: "/admin/privacy", summary: "Tell visitors about cookies and scripts, and turn optional ones off when they are not accepted.", any: ["privacy.manage", "install.settings"], extensionId: "pages" },
  { group: "Settings & Operations", label: "Site scripts", href: "/admin/scripts", summary: "Add header and footer code for every content page, or for one content type.", any: ["scripts.approve", "install.settings"], extensionId: "pages" },
  { group: "Settings & Operations", label: "Google Analytics", href: "/admin/google-analytics", summary: "Add a measurement ID or a Tag Manager container. Only one tag is added.", any: ["install.settings"], extensionId: "google-analytics" },
  { group: "Settings & Operations", label: "Backups", href: "/admin/backups", summary: "Save the database, the code, and the files, and put a saved copy back.", any: ["install.settings"], extensionId: "admin" },
  { group: "Settings & Operations", label: "Status", href: "/admin/status", summary: "See installed versions and apply a published update.", any: ["install.settings"], extensionId: "admin" },
  { group: "Settings & Operations", label: "Development", href: "/admin/development", summary: "See the published release and the work being tested on this development site.", any: ["install.settings"], extensionId: "development" },
  { group: "Settings & Operations", label: "HubSpot", href: "/admin/hubspot", summary: "Connect the site bucket to HubSpot and save the app credentials.", any: ["install.settings"], extensionId: "hubspot" },
  { group: "Settings & Operations", label: "Extensions", href: "/admin/extensions", summary: "Search extensions, turn one on or off, and see who can configure it.", any: ["install.settings"], extensionId: "admin" },
  { group: "Settings & Operations", label: "Cache", href: "/admin/cache", summary: "Turn the public cache on or off, or clear it.", any: ["install.settings"], extensionId: "cache" },
  { group: "Settings & Operations", label: "API keys", href: "/admin/keys", summary: "Choose which roles can create a key. A key follows that person's role.", any: ["install.settings"], extensionId: "management-api" },
];

export const DOCUMENTATION_LINK = { href: "/admin/docs", label: "Documentation", summary: "The operator manual for this install, with a text copy an agent can read." };

export function allDestinations() {
  return [...DESTINATIONS, ...extraDestinations()];
}

export function visibleDestinations(caps: Set<string>, enabledIds?: ReadonlySet<string>, access?: { rank: number; roles: ExtensionAccessMap }) {
  return allDestinations().filter((item) => !enabledIds || enabledIds.has(item.extensionId))
    .filter((item) => item.any.some((cap) => caps.has(cap)) || (item.access && access ? extensionAllows(access.rank, extensionSetRole(access.roles, item.extensionId, item.access.set)) : false));
}
