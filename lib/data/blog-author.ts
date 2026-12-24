import { authorContent } from "@/lib/author-module";
import { query } from "@/lib/data/db";
import { getSetting, setSetting } from "@/lib/data/operations";
import { getTemplate, getTemplateBySlug, saveTemplate } from "@/lib/data/templates";
import { makeInstance, readPageDocument, type ModuleInstance } from "@/lib/page-instances";
import { displayName, getPersonProfile } from "@/lib/person-profile";

const BLOG_AUTHOR = "blog_author_module";

function withAuthor(instances: ModuleInstance[], source?: ModuleInstance) {
  if (instances.some((item) => item.module === "author")) return instances;
  const settings = source?.settings || authorContent({});
  return [...instances, makeInstance("author", settings, instances, source?.machineName || "")];
}

export async function ensureBlogAuthor() {
  if ((await getSetting(BLOG_AUTHOR)) === "1") return;
  const start = await getTemplateBySlug("blog");
  if (!start) return;
  const templateInstances = withAuthor(start.instances);
  if (templateInstances.length !== start.instances.length) {
    await saveTemplate({ id: start.id, title: start.title, instances: templateInstances, bodyClass: start.body_class, kindKey: start.kind_key });
  }
  const template = await getTemplate(start.id);
  if (!template) return;
  const source = template.instances.find((item) => item.module === "author");
  const pages = await query<Array<{ id: string; status: string; author_id: string | null; sections_json: string | null; published_sections_json: string | null }>>(
    "SELECT id, status, author_id, sections_json, published_sections_json FROM pages WHERE kind_key = 'blog' AND status <> 'archived'",
  );
  for (const page of pages) {
    const draft = readPageDocument(page.sections_json);
    if (!draft) continue;
    const nextDraft = withAuthor(draft.instances, source);
    if (nextDraft.length !== draft.instances.length) {
      const json = JSON.stringify({ v: 2, bodyClass: draft.bodyClass, instances: nextDraft });
      await query("UPDATE pages SET sections_json = ? WHERE id = ?", [json, page.id]);
      if (page.status === "published") {
        const live = readPageDocument(page.published_sections_json) || draft;
        const nextLive = withAuthor(live.instances, source);
        await query("UPDATE pages SET published_sections_json = ? WHERE id = ?", [JSON.stringify({ v: 2, bodyClass: live.bodyClass, instances: nextLive }), page.id]);
      }
    }
  }
  const owner = await query<Array<{ id: string }>>("SELECT id FROM people WHERE email = ? AND status = 'active' LIMIT 1", ["smith@smithworks.marketing"]);
  const person = owner[0] ? await getPersonProfile(owner[0].id) : null;
  if (person) {
    await query(
      "UPDATE pages SET author_id = ?, author_name = ? WHERE kind_key = 'blog' AND status <> 'archived' AND (author_id IS NULL OR author_id = '')",
      [person.id, displayName(person) || person.name],
    );
  }
  await setSetting(BLOG_AUTHOR, "1");
  await setSetting("cache_generation", String(Date.now()));
}
