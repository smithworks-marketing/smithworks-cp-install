import fs from "node:fs";
import path from "node:path";
import { BLOG_POSTS, RETIRED_BLOG_SLUGS } from "@/lib/blog-posts";
import { createContentKind, listContentKinds, saveContentKindPattern, saveKindTemplates } from "@/lib/data/content-kinds";
import { query } from "@/lib/data/db";
import { archivePage, createPage, getFileByName, getSetting, pruneTags, publishPage, rememberTags, saveFile, setSetting, updatePageDraft } from "@/lib/data/operations";
import { displayName, getPersonProfile } from "@/lib/person-profile";
import { PORTAL_IMAGE_BYTES } from "./portal-images";
import { getTemplate, getTemplateBySlug, pageDocumentFromTemplate, saveTemplate } from "@/lib/data/templates";
import { filesDirectory } from "@/lib/files-storage";
import { authorContent } from "@/lib/author-module";
import { heroContent } from "@/lib/hero";
import { cleanHtml } from "@/lib/html";
import { makeInstance, type ModuleInstance } from "@/lib/page-instances";
import { slugify } from "@/lib/page-slug";
import type { PageSummary } from "@/lib/page-summary";
import { richTextContent } from "@/lib/rich-text";

const BLOG_PATTERN = "/blog/[node-title]";
const BENEFIT_FLAG = "blog_benefit_posts";
export const STARTER_POSTS_KEY = "starter_blog_posts";

export function readStarterPosts(text: string | null) {
  if (!text) return {} as Record<string, string>;
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const record: Record<string, string> = {};
    for (const [slug, id] of Object.entries(parsed)) {
      if (typeof id === "string" && id) record[slug] = id;
    }
    return record;
  } catch {
    return {};
  }
}

export function starterPostStep(knownId: string, pages: Array<{ id: string; status: string }>) {
  const known = knownId ? pages.find((page) => page.id === knownId) : undefined;
  if (knownId && !known) return { create: false, id: knownId };
  if (known?.status === "archived") return { create: false, id: known.id };
  const published = pages.find((page) => page.status === "published");
  if (published) return { create: false, id: published.id };
  const archived = pages.find((page) => page.status === "archived");
  if (archived) return { create: false, id: archived.id };
  const draft = pages.find((page) => page.status !== "archived");
  if (draft) return { create: true, id: draft.id };
  return { create: true, id: "" };
}

const summary: PageSummary = {
  title: { source: "module", custom: "", module: "Hero-1", field: "headings.0" },
  image: { source: "module", custom: "", module: "Hero-1", field: "image" },
  text: { source: "module", custom: "", module: "Rich-text-1", field: "text" },
};

function heroDir() {
  const candidates = [
    path.join(process.cwd(), "install", "blog-heroes"),
    path.join(process.cwd(), "..", "install", "blog-heroes"),
  ];
  return candidates.find((dir) => fs.existsSync(dir)) || "";
}

function banner(image = "", title = "") {
  return heroContent({
    layout: "text-left",
    textColor: "white",
    textAlign: "left",
    headings: title ? [{ text: title, level: "h1" }] : [],
    image,
    anchor: "center center",
    overlay: { brand: "black", hex: "", opacity: "46" },
    height: { height: "custom", custom: "480", align: "middle" },
    heightMobile: { on: true, height: "custom", custom: "320", align: "middle" },
    inner: { width: "large", custom: "", marginTop: "0", marginBottom: "0", padTop: "72", padRight: "0", padBottom: "72", padLeft: "0" },
  });
}

function article(html: string) {
  return richTextContent({
    text: html,
    inner: { width: "small", custom: "", marginTop: "0", marginBottom: "0", padTop: "56", padRight: "0", padBottom: "72", padLeft: "0" },
  });
}

function templateInstances() {
  const instances: ModuleInstance[] = [];
  instances.push(makeInstance("hero", banner(), instances));
  instances.push(makeInstance("rich-text", article(""), instances));
  instances.push(makeInstance("author", authorContent({}), instances));
  return instances;
}

function imageFile(name: string) {
  const dirs = [
    heroDir(),
    path.join(process.cwd(), "install", "portal-home"),
    path.join(process.cwd(), "..", "install", "portal-home"),
  ].filter(Boolean);
  return dirs.map((dir) => path.join(dir, name)).find((file) => fs.existsSync(file)) || "";
}

async function ensureImage(name: string) {
  const found = await getFileByName(name);
  if (found) return String(found.id);
  const source = imageFile(name);
  const bytes = source ? fs.readFileSync(source) : Buffer.from(PORTAL_IMAGE_BYTES[name] || "", "base64");
  if (!bytes.length) throw new Error(`The blog image ${name} is not in the install set.`);
  const storageKey = `blog-${Date.now()}-${name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
  const directory = filesDirectory();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(directory, storageKey), bytes);
  return saveFile({ name, mime: "image/jpeg", bytes: bytes.length, visibility: "public", storageKey });
}

export async function ensureBlogReady() {
  const images = new Map<string, string>();
  for (const post of BLOG_POSTS) {
    if (!images.has(post.image)) images.set(post.image, await ensureImage(post.image));
  }
  let template = await getTemplateBySlug("blog");
  const used = template
    ? await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM pages WHERE template_id = ?", [template.id])
    : [];
  if (!template) {
    const id = await saveTemplate({ title: "Blog", instances: templateInstances(), bodyClass: "", kindKey: "blog", summary });
    template = await getTemplate(id);
  } else if (Number(used[0]?.n || 0) === 0) {
    await saveTemplate({ id: template.id, title: "Blog", instances: templateInstances(), bodyClass: "", kindKey: "blog", summary });
    template = await getTemplate(template.id);
  }
  if (!template) return;
  const kinds = await listContentKinds();
  if (!kinds.some((kind) => kind.kind_key === "blog")) {
    await createContentKind("Blog", "An article. A list can show these together.", [template.id]);
  }
  const pattern = kinds.find((kind) => kind.kind_key === "blog")?.path_pattern;
  if (pattern !== BLOG_PATTERN) await saveContentKindPattern("blog", BLOG_PATTERN);
  const assigned = await query<Array<{ template_id: string }>>("SELECT template_id FROM content_kind_templates WHERE kind_key = 'blog'");
  if (!assigned.some((row) => row.template_id === template.id)) await saveKindTemplates("blog", [template.id]);

  const author = await blogAuthor();
  const record = readStarterPosts(await getSetting(STARTER_POSTS_KEY));
  let remembered = false;
  for (const post of BLOG_POSTS) {
    const slug = `blog/${slugify(post.title)}`;
    const knownId = record[slug] || "";
    const rows = await query<Array<{ id: string; status: string }>>(
      knownId ? "SELECT id, status FROM pages WHERE slug = ? OR id = ?" : "SELECT id, status FROM pages WHERE slug = ?",
      knownId ? [slug, knownId] : [slug],
    );
    const step = starterPostStep(knownId, rows);
    if (step.id && record[slug] !== step.id) {
      record[slug] = step.id;
      remembered = true;
    }
    if (!step.create) continue;
    const html = cleanHtml(post.html);
    const instances: ModuleInstance[] = [];
    instances.push(makeInstance("hero", banner(images.get(post.image) || "", post.title), instances));
    instances.push(makeInstance("rich-text", article(html), instances));
    instances.push(makeInstance("author", authorContent({}), instances));
    const id = step.id || await createPage({
      contentType: "public",
      kindKey: "blog",
      title: post.title,
      authorId: author?.id || null,
      authorName: author ? displayName(author) || author.name : "Smithworks",
    });
    const tags = await rememberTags(post.tags);
    await updatePageDraft(id, {
      title: post.title,
      kind_key: "blog",
      template_id: template.id,
      sections_json: JSON.stringify(pageDocumentFromTemplate(instances, "")),
      body_html: html,
      body_class: "",
      meta_description: post.meta,
      summary_json: JSON.stringify(summary),
      tags_json: JSON.stringify(tags),
    });
    await publishPage(id);
    if (record[slug] !== id) {
      record[slug] = id;
      remembered = true;
    }
  }
  if (remembered) await setSetting(STARTER_POSTS_KEY, JSON.stringify(record));
  await retireReplacedPosts();
  await pruneTags();
}

async function blogAuthor() {
  const owner = await query<Array<{ id: string }>>("SELECT id FROM people WHERE email = ? AND status = 'active' LIMIT 1", ["smith@smithworks.marketing"]);
  return owner[0] ? getPersonProfile(owner[0].id) : null;
}

async function retireReplacedPosts() {
  if ((await getSetting(BENEFIT_FLAG)) === "1") return;
  for (const slug of RETIRED_BLOG_SLUGS) {
    const rows = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE slug = ? AND status <> 'archived'", [slug]);
    if (rows[0]) await archivePage(rows[0].id);
  }
  await setSetting(BENEFIT_FLAG, "1");
}
