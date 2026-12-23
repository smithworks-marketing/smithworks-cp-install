import { query } from "@/lib/data/db";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { setExtensionEnabled } from "@/lib/extension-state";
import { googleMeasurementId } from "@/lib/google-analytics";
import { heroContent } from "@/lib/hero";
import { ensureMainMenu, listMenuLinks, saveMenuTree, type MenuDraftItem } from "@/lib/menu";
import { slugify } from "@/lib/page-slug";
import { listingSettings, makeInstance, type ModuleInstance } from "@/lib/page-instances";
import {
  OperationError,
  createPage,
  getSetting,
  listCompanies,
  publishPage,
  saveSiteInformation,
  setSetting,
  unpublishPage,
  updateCompany,
  updatePageDraft,
} from "@/lib/data/operations";
import { getTemplate, getTemplateBySlug, pageDocumentFromTemplate, saveTemplate } from "@/lib/data/templates";

export const SETUP_WIZARD = "setup_wizard";

export type SetupChoices = {
  publicHome: boolean;
  blog: boolean;
  email: boolean;
  contactForm: boolean;
  hubspot: boolean;
  ai: boolean;
  analytics: boolean;
};

export const SETUP_DEFAULTS: SetupChoices = {
  publicHome: true,
  blog: true,
  email: true,
  contactForm: true,
  hubspot: false,
  ai: false,
  analytics: false,
};

export function wizardExtensions(choices: SetupChoices) {
  const forms = choices.contactForm || choices.hubspot;
  const enable = [
    forms ? "forms" : "",
    choices.hubspot ? "crm" : "",
    choices.hubspot ? "hubspot" : "",
    choices.email ? "resend" : "",
    choices.ai ? "ai" : "",
    choices.analytics ? "google-analytics" : "",
  ].filter(Boolean);
  const disable = [
    choices.hubspot ? "" : "hubspot",
    forms ? "" : "crm",
    forms ? "" : "forms",
    choices.email ? "" : "resend",
    choices.ai ? "" : "ai",
    choices.analytics ? "" : "google-analytics",
  ].filter(Boolean);
  return { enable, disable };
}

export function readSetupChoices(form: FormData): SetupChoices {
  return {
    publicHome: form.get("publicHome") === "1",
    blog: form.get("blog") === "1",
    email: form.get("email") === "1",
    contactForm: form.get("contactForm") === "1",
    hubspot: form.get("hubspot") === "1",
    ai: form.get("ai") === "1",
    analytics: form.get("analytics") === "1",
  };
}

export async function setupWizardOpen() {
  return (await getSetting(SETUP_WIZARD)) === "open";
}

function blankItem(label: string, pageId: string): MenuDraftItem {
  return {
    id: `new:${crypto.randomUUID()}`,
    label,
    kind: "page",
    pageId,
    destination: "",
    parentId: "",
    iconId: "",
    iconOnly: false,
    iconSide: "left",
    newWindow: false,
    groupIds: [],
  };
}

async function homepageId() {
  const rows = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE is_homepage = 1 LIMIT 1");
  return rows[0] || null;
}

async function settleHomepage(choices: SetupChoices, siteName: string, description: string, actorId: string) {
  const home = await homepageId();
  if (!choices.publicHome) {
    if (home?.status === "published") await unpublishPage(home.id, actorId);
    return "";
  }
  if (home?.status === "published") return home.id;
  const meta = description.trim().slice(0, 160) || `${siteName} — pages, forms, and the team home.`;
  const id = home?.id || await createPage({ contentType: "public", title: "Home", slug: "/", authorName: siteName });
  await updatePageDraft(id, { title: "Home", meta_description: meta });
  await publishPage(id, actorId);
  return id;
}

async function blogListing(siteName: string, actorId: string) {
  const rows = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE slug = 'blog' AND status <> 'archived' LIMIT 1");
  if (rows[0]?.status === "published") return rows[0].id;
  let template = await getTemplateBySlug("blog-listing");
  if (!template) {
    const instances: ModuleInstance[] = [];
    instances.push(makeInstance("hero", heroContent({
      headings: [{ text: "Blog", level: "h1" }],
      text: "<p>Articles about running this site.</p>",
      buttons: [],
    }), instances));
    instances.push(makeInstance("listing", listingSettings({
      headings: [{ text: "Articles", level: "h2" }],
      text: "<p>Every article, with the picture, the title, and a way to keep reading.</p>",
      source: "kind:blog",
      limit: "12",
      display: "cards",
      pager: true,
      showImage: true,
      showTitle: true,
      showText: true,
      showButton: true,
      buttonLabel: "Read More",
      linkCard: true,
    }), instances));
    const templateId = await saveTemplate({ title: "Blog listing", instances, bodyClass: "", kindKey: "page" });
    template = await getTemplate(templateId);
  }
  const id = rows[0]?.id || await createPage({ contentType: "public", kindKey: "page", title: "Blog", slug: "blog", authorName: siteName });
  await updatePageDraft(id, {
    title: "Blog",
    kind_key: "page",
    template_id: template?.id || "",
    sections_json: JSON.stringify(pageDocumentFromTemplate(template?.instances || [], "")),
    meta_description: "Articles about running this site.",
  });
  await publishPage(id, actorId);
  return id;
}

async function fillMenu(homeId: string, blogId: string) {
  await ensureMainMenu();
  const menus = await query<Array<{ id: string }>>("SELECT id FROM menus WHERE menu_key = 'main' LIMIT 1");
  const menuId = menus[0]?.id || "";
  if (!menuId) return;
  const links = await listMenuLinks(menuId);
  if (links.length) return;
  const items = [
    homeId ? blankItem("Home", homeId) : null,
    blogId ? blankItem("Blog", blogId) : null,
  ].filter((item): item is MenuDraftItem => Boolean(item));
  if (items.length) await saveMenuTree(menuId, items);
}

export async function applySetupWizard(input: {
  actorId: string;
  siteName: string;
  description: string;
  timezone: string;
  organization: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postal: string;
  country: string;
  phone: string;
  email: string;
  measurementId: string;
  choices: SetupChoices;
}) {
  if ((await getSetting(SETUP_WIZARD)) !== "open") throw new OperationError("This site is already set up.");
  const measurement = input.measurementId.trim();
  if (input.choices.analytics && measurement && !googleMeasurementId(measurement)) throw new OperationError("Enter a measurement ID that starts with G-.");
  const organization = input.organization.replace(/\s+/g, " ").trim();
  if (!organization) throw new OperationError("Enter an organization name.");
  if (organization.length > 80) throw new OperationError("The organization name is too long.");
  await saveSiteInformation({
    name: input.siteName,
    description: input.description,
    adminId: input.actorId,
    timezone: input.timezone,
    address1: input.address1,
    address2: input.address2,
    city: input.city,
    state: input.state,
    postal: input.postal,
    country: input.country,
    phone: input.phone,
    email: input.email,
  });
  const companies = await listCompanies();
  const company = companies.find((item) => item.name === "Smithworks") || companies[0];
  if (company) await updateCompany(company.id, organization, input.timezone, input.actorId);
  const plan = wizardExtensions(input.choices);
  for (const id of plan.enable) await setExtensionEnabled(id, true, input.actorId);
  for (const id of plan.disable) await setExtensionEnabled(id, false, input.actorId);
  if (input.choices.analytics && googleMeasurementId(measurement)) {
    await setSetting("google_tag_kind", "analytics");
    await setSetting("google_measurement_id", googleMeasurementId(measurement));
    await setSetting("google_container_id", "");
  }
  const homeId = await settleHomepage(input.choices, input.siteName.trim(), input.description, input.actorId);
  const blogId = input.choices.blog ? await blogListing(input.siteName.trim(), input.actorId) : "";
  if (!input.choices.blog) {
    for (const post of BLOG_POSTS) {
      const slug = `blog/${slugify(post.title)}`;
      const rows = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE slug = ? AND status <> 'archived'", [slug]);
      if (rows[0]?.status === "published") await unpublishPage(rows[0].id, input.actorId);
    }
  }
  await fillMenu(homeId, blogId);
  await setSetting(SETUP_WIZARD, "done");
}
