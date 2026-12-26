import { query } from "@/lib/data/db";
import { getSetting, publishPage, setSetting, updatePageDraft } from "@/lib/data/operations";
import { getTemplate, getTemplateBySlug, listModuleDefaults, saveModuleDefault, saveTemplate } from "@/lib/data/templates";
import { listingSettings, makeInstance, readPageDocument, resetAll } from "@/lib/page-instances";

const HOME_LISTING = "home_listing_reset";

export async function ensureHomeListing() {
  const start = await getTemplateBySlug("start");
  if (!start) return;
  if (!start.instances.some((item) => item.module === "listing")) {
    const instances = [...start.instances, makeInstance("listing", {
      source: "kind:blog",
      limit: "3",
      display: "cards",
      pager: false,
      showImage: true,
      showTitle: true,
      showText: true,
      showAuthor: true,
      showTags: true,
      showDate: true,
      showButton: true,
      buttonLabel: "Read More",
      linkCard: true,
      linkTitle: false,
    }, start.instances)];
    await saveTemplate({ id: start.id, title: start.title, instances, bodyClass: start.body_class });
  }
  if ((await getSetting(HOME_LISTING)) === "1") return;
  const homes = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE is_homepage = 1 LIMIT 1");
  const home = homes[0];
  if (!home) return;
  const template = await getTemplate(start.id);
  if (!template) return;
  const next = { v: 2 as const, ...resetAll(template.instances, template.body_class) };
  const json = JSON.stringify(next);
  await updatePageDraft(home.id, { sections_json: json, body_class: next.bodyClass, template_id: template.id });
  if (home.status === "published") await query("UPDATE pages SET published_sections_json = ? WHERE id = ?", [json, home.id]);
  await setSetting(HOME_LISTING, "1");
}

const CARD_LAYOUT = "blog_card_layout";
const CARD_CHROME = {
  columnBackground: { brand: "light", hex: "", opacity: "100" },
  boxBorder: { weight: "0", color: { brand: "", hex: "", opacity: "" } },
  boxSpace: { marginTop: "0", marginBottom: "0", padTop: "20", padRight: "20", padBottom: "20", padLeft: "20" },
};

export async function ensureBlogCardLayout() {
  if ((await getSetting(CARD_LAYOUT)) === "1") return;
  const defaults = await listModuleDefaults();
  const cardsDefault = defaults.cards || {};
  const cardsStyle = cardsDefault.cardStyle && typeof cardsDefault.cardStyle === "object" ? cardsDefault.cardStyle as Record<string, unknown> : {};
  await saveModuleDefault("cards", { ...cardsDefault, cardStyle: { ...cardsStyle, ...CARD_CHROME } });
  await saveModuleDefault("listing", listingSettings({
    ...(defaults.listing || {}),
    display: "cards",
    showAuthor: true,
    showTags: true,
    showDate: true,
    showButton: true,
    buttonLabel: "Read More",
    linkCard: true,
  }));
  const start = await getTemplateBySlug("start");
  if (!start) return;
  const instances = start.instances.map((item) => {
    if (item.module === "listing") {
      return {
        ...item,
        settings: listingSettings({
          ...item.settings,
          display: "cards",
          showAuthor: true,
          showTags: true,
          showDate: true,
          showButton: true,
          buttonLabel: "Read More",
          linkCard: true,
        }),
      };
    }
    if (item.module === "cards") {
      const style = item.settings.cardStyle && typeof item.settings.cardStyle === "object" ? item.settings.cardStyle as Record<string, unknown> : {};
      return { ...item, settings: { ...item.settings, cardStyle: { ...style, ...CARD_CHROME } } };
    }
    return item;
  });
  await saveTemplate({ id: start.id, title: start.title, instances, bodyClass: start.body_class });
  const homes = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE is_homepage = 1 LIMIT 1");
  const home = homes[0];
  if (!home) return;
  const template = await getTemplate(start.id);
  if (!template) return;
  const next = { v: 2 as const, ...resetAll(template.instances, template.body_class) };
  await updatePageDraft(home.id, { sections_json: JSON.stringify(next), body_class: next.bodyClass, template_id: template.id });
  try {
    await publishPage(home.id);
  } catch (error) {
    if (home.status !== "published") throw error;
    await query("UPDATE pages SET published_sections_json = ? WHERE id = ?", [JSON.stringify(next), home.id]);
  }
  await setSetting(CARD_LAYOUT, "1");
}

const HOME_VERSIONS = "home_listing_versions";
const VERSION_SHARED = {
  source: "kind:blog",
  pager: false,
  showImage: true,
  showTitle: true,
  showText: true,
  showAuthor: true,
  showTags: true,
  showDate: true,
  showButton: true,
  buttonLabel: "Read More",
  linkCard: true,
  linkTitle: false,
};
const HOME_VERSIONS_SETTINGS = [
  { ...VERSION_SHARED, display: "section", limit: "4", imageSide: "alternate" },
  { ...VERSION_SHARED, display: "cards", limit: "3", tags: ["Getting started"] },
  { ...VERSION_SHARED, display: "cards", limit: "3", tags: ["In the work"] },
];

function withListingVersions(raw: string | null) {
  const doc = readPageDocument(raw);
  if (!doc) return null;
  if (doc.instances.some((item) => item.module === "listing" && item.settings.display === "section")) return raw;
  let instances = doc.instances;
  for (const settings of HOME_VERSIONS_SETTINGS) instances = [...instances, makeInstance("listing", settings, instances)];
  return JSON.stringify({ v: 2, bodyClass: doc.bodyClass, instances });
}

export async function ensureHomeListingVersions() {
  if ((await getSetting(HOME_VERSIONS)) === "1") return;
  const homes = await query<Array<{ id: string; status: string; sections_json: string | null; published_sections_json: string | null }>>(
    "SELECT id, status, sections_json, published_sections_json FROM pages WHERE is_homepage = 1 LIMIT 1",
  );
  const home = homes[0];
  if (!home) return;
  const draft = withListingVersions(home.sections_json);
  if (!draft) return;
  const published = home.status === "published" ? withListingVersions(home.published_sections_json || home.sections_json) : null;
  await query(
    "UPDATE pages SET sections_json = ?, published_sections_json = CASE WHEN ? IS NULL THEN published_sections_json ELSE ? END WHERE id = ?",
    [draft, published, published, home.id],
  );
  await setSetting("cache_generation", String(Date.now()));
  await setSetting(HOME_VERSIONS, "1");
}

const HOME_SIMPLE_END = "home_listing_simple_end";

export function simpleListDocument(raw: string | null) {
  const doc = readPageDocument(raw);
  if (!doc) return null;
  let changed = false;
  const instances = doc.instances.map((item) => {
    if (item.module !== "listing") return item;
    const tags = Array.isArray(item.settings.tags) ? item.settings.tags : [];
    const flipped = item.settings.display === "list" && item.settings.source === "kind:blog" && String(item.settings.limit) === "3" && tags.length === 0;
    if (!flipped) return item;
    changed = true;
    return { ...item, settings: listingSettings({ ...item.settings, display: "cards" }) };
  });
  const hasSimple = instances.some((item) => item.module === "listing" && item.settings.display === "list" && String(item.settings.limit) === "10");
  const next = hasSimple ? instances : [...instances, makeInstance("listing", {
    source: "kind:blog",
    limit: "10",
    display: "list",
    pager: false,
    showTitle: true,
    linkTitle: true,
  }, instances)];
  if (!hasSimple) changed = true;
  if (!changed) return raw;
  return JSON.stringify({ v: 2, bodyClass: doc.bodyClass, instances: next });
}

export async function ensureHomeSimpleList() {
  if ((await getSetting(HOME_SIMPLE_END)) === "1") return;
  const homes = await query<Array<{ id: string; status: string; sections_json: string | null; published_sections_json: string | null }>>(
    "SELECT id, status, sections_json, published_sections_json FROM pages WHERE is_homepage = 1 LIMIT 1",
  );
  const home = homes[0];
  if (!home) return;
  const draft = simpleListDocument(home.sections_json);
  if (!draft) return;
  const publishedSource = home.status === "published" ? home.published_sections_json || home.sections_json : null;
  const published = publishedSource ? simpleListDocument(publishedSource) : null;
  if (draft !== home.sections_json || (publishedSource && published !== publishedSource)) {
    await query(
      "UPDATE pages SET sections_json = ?, published_sections_json = CASE WHEN ? IS NULL THEN published_sections_json ELSE ? END WHERE id = ?",
      [draft, published, published, home.id],
    );
    await setSetting("cache_generation", String(Date.now()));
  }
  await setSetting(HOME_SIMPLE_END, "1");
}
