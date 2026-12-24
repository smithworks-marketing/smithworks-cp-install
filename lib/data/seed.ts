import fs from "node:fs";
import { hashPassword } from "../password";
import { query } from "./db";
import { alignStoredStarter } from "../theme-starter";
import { DEFAULT_THEME_KEY, themeLabel, themePackageKeys } from "../theme-fields";
import { STARTER_IMAGE_NAMES } from "../page-starter";
import { blankPaint } from "../hero";
import { notFoundForDisplay, notFoundPayload } from "../system-pages";
import { ensureBlogReady } from "./blog-ready";
import { ensureBlogAuthor } from "./blog-author";
import { ensureBlogCardLayout, ensureHomeListing, ensureHomeListingVersions, ensureHomeSimpleList } from "./home-listing";
import { ensureEmailLibrary } from "./emails";
import { ensureContentKinds } from "./content-kinds";
import { ensureModuleLibrary } from "./templates";
import { addGroupMember, addMembership, assignGrant, authenticate, createCompany, createPerson, ensureTheme, getFileByName, getSetting, listCompanies, listForms, saveThemeSettings, setPasswordHash, setSetting, themeByKey } from "./operations";
import { migrate } from "./migrate";
import { ensureEmailSubscriptions } from "./subscriptions";
import { ensurePortalHome } from "./portal-home";
import { ensureStaffHome, ensureStaffShortcuts, ensureStaffWelcome } from "./staff-home";

function loadStaffEmail() {
  if (process.env.STAFF_EMAIL) return process.env.STAFF_EMAIL.toLowerCase();
  const path = process.env.AUTH0_ENV_FILE;
  if (!path || !fs.existsSync(path)) return "";
  for (const line of fs.readFileSync(path, "utf8").split("\n")) {
    if (line.startsWith("STAFF_EMAIL=")) return line.slice("STAFF_EMAIL=".length).trim().toLowerCase();
  }
  return "";
}

export async function main() {
  await migrate();
  for (const key of themePackageKeys()) await ensureTheme(key, themeLabel(key), {});
  const installed = await themeByKey(DEFAULT_THEME_KEY);
  const settings = installed ? JSON.parse(installed.settings_json) as Record<string, string> : {};
  if (settings.primary === "#0f6b4c") {
    await saveThemeSettings(DEFAULT_THEME_KEY, {
      ...settings,
      primary: "#005287",
      secondary: "#c93520",
      body_color: "#182120",
      headings_color: "#182120",
      link_color: "#0072b2",
      link_hover_color: "#005287",
      borders: "#e5e7ea",
      body_bg: "#ffffff",
    });
  } else if (settings.accent && !settings.primary) {
    await saveThemeSettings(DEFAULT_THEME_KEY, {
      ...settings,
      primary: settings.accent,
      body_color: settings.ink || "#17211f",
      heading_color: settings.ink || "#17211f",
      background: settings.paper || "#f6f7f4",
      link_color: settings.accent,
      body_font: "Segoe UI, Helvetica Neue, sans-serif",
      heading_font: "Segoe UI, Helvetica Neue, sans-serif",
      body_font_size: "16px",
      button_background: settings.accent,
      button_color: "#ffffff",
      button_radius: "4px",
      button_padding: "0.55rem 0.9rem",
      form_border: "#d5ddd9",
      form_radius: "4px",
      container_width: "72rem",
      section_padding: "1.25rem",
    });
  }
  const themes = await query<Array<{ theme_key: string; settings_json: string }>>("SELECT theme_key, settings_json FROM themes");
  for (const theme of themes) {
    const stored = JSON.parse(theme.settings_json) as Record<string, string>;
    const aligned = alignStoredStarter(stored);
    if (aligned !== stored) await saveThemeSettings(theme.theme_key, aligned);
  }
  if ((await getSetting("public_cache")) === null) await setSetting("public_cache", "off");
  if ((await getSetting("public_publishing")) === null) await setSetting("public_publishing", "on");
  if ((await getSetting("customer_area")) === null) await setSetting("customer_area", "on");
  if ((await getSetting("retention_pages_days")) === null) await setSetting("retention_pages_days", "0");
  if ((await getSetting("form_rate_per_hour")) === null) await setSetting("form_rate_per_hour", "30");
  if ((await getSetting("site_name")) === null) await setSetting("site_name", "Smithworks CP");
  if ((await getSetting("site_description")) === null) await setSetting("site_description", "Customer portal");
  if ((await getSetting("site_timezone")) === null) await setSetting("site_timezone", "America/Boise");
  if ((await getSetting("not_found_plain_background")) === null) {
    const raw = await getSetting("not_found_page");
    if (raw) {
      const stored = notFoundForDisplay(raw);
      stored.richText.background = blankPaint();
      stored.richText.overlay = blankPaint();
      await setSetting("not_found_page", notFoundPayload(stored.title, stored.document));
    }
    await setSetting("not_found_plain_background", "1");
  }
  const companies = await listCompanies();
  let companyId = companies.find((company) => company.name === "Smithworks")?.id;
  if (!companyId) companyId = await createCompany("Smithworks", "America/Boise");
  const email = loadStaffEmail();
  if (email) {
    const personId = await createPerson({ email, name: "Smithworks staff" });
    await addMembership(personId, companyId);
    await assignGrant({ personId, presetKey: "install-administrator", setup: true });
    await assignGrant({ personId, presetKey: "content-editor", setup: true });
    await assignGrant({ personId, presetKey: "content-publisher", setup: true });
    await assignGrant({ personId, presetKey: "scripts.approve", kind: "capability", setup: true });
    await assignGrant({ personId, presetKey: "privacy.manage", kind: "capability", setup: true });
    await assignGrant({ personId, presetKey: "records.purge", kind: "capability", setup: true });
    const staffGroup = await query<Array<{ id: string }>>("SELECT id FROM access_groups WHERE group_key = 'staff'");
    if (staffGroup[0]) await addGroupMember(staffGroup[0].id, personId);
    const password = process.env.ADMIN_PASSWORD || "";
    if (password && !(await authenticate(email, password))) {
      await setPasswordHash(personId, await hashPassword(password));
    }
    if ((await getSetting("site_admin_id")) === null) await setSetting("site_admin_id", personId);
  }
  const [hero, design, build, handoff, forms] = await Promise.all([
    getFileByName(STARTER_IMAGE_NAMES.hero),
    getFileByName(STARTER_IMAGE_NAMES.design),
    getFileByName(STARTER_IMAGE_NAMES.build),
    getFileByName(STARTER_IMAGE_NAMES.handoff),
    listForms(),
  ]);
  const contact = forms.find((item) => String(item.title).trim().toLowerCase() === "contact us")
    || forms.find((item) => /contact/i.test(String(item.title)));
  await ensureModuleLibrary({
    hero: hero ? String(hero.id) : "",
    design: design ? String(design.id) : "",
    build: build ? String(build.id) : "",
    handoff: handoff ? String(handoff.id) : "",
    formId: contact ? String(contact.id) : "",
  });
  await ensureContentKinds();
  await ensureEmailLibrary();
  try {
    await ensureBlogReady();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Blog setup did not finish.");
  }
  try {
    await ensureHomeListing();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Home listing did not finish.");
  }
  try {
    await ensureBlogCardLayout();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Card layout did not finish.");
  }
  try {
    await ensureHomeListingVersions();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Home listing versions did not finish.");
  }
  try {
    await ensureHomeSimpleList();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Home simple list did not finish.");
  }
  try {
    await ensureBlogAuthor();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Author module did not finish.");
  }
  try {
    await ensureEmailSubscriptions();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Email subscriptions did not finish.");
  }
  try {
    await ensureStaffHome();
    await ensureStaffWelcome();
    await ensureStaffShortcuts();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Staff home did not finish.");
  }
  try {
    await ensurePortalHome();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Portal home did not finish.");
  }
  console.log("Seed complete");
}

if (process.argv[1]?.endsWith("seed.ts")) {
  main().then(() => process.exit(0)).catch((error) => {
    console.error(error instanceof Error ? error.message : "Seed failed");
    process.exit(1);
  });
}
