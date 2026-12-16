import fs from "node:fs";
import path from "node:path";
import { filesDirectory } from "@/lib/files-storage";
import { portalModules, type PortalImages } from "@/lib/page-starter";
import { makeInstance, type ModuleInstance } from "@/lib/page-instances";
import { query } from "./db";
import { createPage, getFileByName, getSetting, listForms, publishPage, saveFile, setSetting, updatePageDraft } from "./operations";
import { PORTAL_IMAGE_BYTES } from "./portal-images";
import { pageDocumentFromTemplate, saveModuleDefault } from "./templates";

const FLAG = "portal_home_pictures";
const NAMES = {
  hero: "sw-portal-hero.jpg",
  pages: "sw-portal-pages.jpg",
  dashboards: "sw-portal-dashboards.jpg",
  people: "sw-portal-people.jpg",
} as const;
const ORDER = ["hero", "cards", "media", "rich-text", "listing", "author", "form"] as const;

async function installImage(name: string) {
  const found = await getFileByName(name);
  if (found) return String(found.id);
  const candidates = [
    path.join(process.cwd(), "install", "portal-home", name),
    path.join(process.cwd(), "..", "install", "portal-home", name),
  ];
  const source = candidates.find((candidate) => fs.existsSync(candidate)) || "";
  const bytes = source ? fs.readFileSync(source) : Buffer.from(PORTAL_IMAGE_BYTES[name] || "", "base64");
  if (!bytes.length) return "";
  const storageKey = `portal-${Date.now()}-${name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
  const directory = filesDirectory();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(directory, storageKey), bytes);
  return saveFile({ name, mime: "image/jpeg", bytes: bytes.length, visibility: "public", storageKey });
}

export async function ensurePortalHome() {
  if ((await getSetting(FLAG)) === "1") return;
  const images: PortalImages = {
    hero: await installImage(NAMES.hero),
    pages: await installImage(NAMES.pages),
    dashboards: await installImage(NAMES.dashboards),
    people: await installImage(NAMES.people),
    formId: "",
  };
  const forms = await listForms();
  const contact = forms.find((form) => form.title.trim().toLowerCase() === "contact us") || forms[0];
  if (contact) images.formId = contact.id;
  if (!images.hero || !images.pages || !images.dashboards || !images.people) return;
  const modules = portalModules(images);
  for (const module of ORDER) await saveModuleDefault(module, { ...modules[module] });
  const homes = await query<Array<{ id: string; title: string }>>("SELECT id, title FROM pages WHERE is_homepage = 1 LIMIT 1");
  let id = homes[0]?.id || "";
  if (!id) id = await createPage({ contentType: "public", title: "Home", slug: "/", authorName: "Smithworks" });
  const instances: ModuleInstance[] = [];
  for (const module of ORDER) {
    const instance = makeInstance(module, modules[module], instances);
    if (module === "form") instance.settings.moduleId = "contact";
    instances.push(instance);
  }
  const doc = pageDocumentFromTemplate(instances, "");
  await updatePageDraft(id, {
    title: homes[0]?.title || "Home",
    sections_json: JSON.stringify(doc),
    body_class: "",
    meta_description: "Pages, forms, email, and dashboards for the team that runs the site.",
  });
  await publishPage(id);
  await setSetting(FLAG, "1");
}
