"use server";

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { getPage, OperationError, recordPageVersion, updatePageDraft } from "@/lib/data/operations";
import { redirectUnlessAuthoredPage } from "@/lib/page-author";
import {
  archiveTemplate,
  deleteTemplate,
  getTemplate,
  getTemplateBySlug,
  listModuleDefaults,
  recordTemplateVersion,
  saveModuleDefault,
  saveTemplate,
} from "@/lib/data/templates";
import { templateIdsForKind } from "@/lib/data/content-kinds";
import { readSummary, summaryFromForm } from "@/lib/page-summary";
import { customHeightSaveError } from "@/lib/hero";
import {
  acceptedResetTemplate,
  bodyClassTokens,
  isContentModule,
  isPlaceableModule,
  parseSettings,
  readPageDocument,
  resetAll,
  resetInstanceToDefault,
  resetTabs,
  type ResetTab,
} from "@/lib/page-instances";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function tabsOf(form: FormData): ResetTab[] {
  return form.getAll("resetTab").map(String).filter((tab): tab is ResetTab => tab === "content" || tab === "layout" || tab === "style");
}

export async function saveModuleDefaultAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit modules.");
  const module = text(form, "module");
  if (!isPlaceableModule(module)) throw new Error("That module was not found.");
  const field = module === "hero" ? "heroJson" : module === "cards" ? "cardsJson" : module === "rich-text" ? "richTextJson" : module === "author" ? "authorJson" : module === "headlines" ? "headlinesJson" : module === "five-star" ? "fiveStarJson" : module === "form" ? "formJson" : module === "media" ? "mediaJson" : module === "listing" ? "listingJson" : module === "search" ? "searchJson" : `${module}Json`;
  let settings: Record<string, unknown> = {};
  try {
    settings = JSON.parse(String(form.get(field) || "{}")) as Record<string, unknown>;
  } catch {
    settings = {};
  }
  const heightError = customHeightSaveError(settings);
  if (heightError) redirect(`/admin/modules/${module}?error=${encodeURIComponent(heightError)}`);
  const parsed = parseSettings(module, settings);
  parsed.moduleId = "";
  await saveModuleDefault(module, parsed);
  redirect(`/admin/modules/${module}?saved=1`);
}

export async function saveTemplateAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit templates.");
  const id = text(form, "id");
  const raw = String(form.get("instancesJson") || "");
  const heightError = customHeightSaveError(raw);
  if (heightError) redirect(`/admin/templates/${id}?error=${encodeURIComponent(heightError)}`);
  const document = readPageDocument(raw);
  if (!document) redirect(`/admin/templates/${id}?error=${encodeURIComponent("The template could not be read.")}`);
  document.bodyClass = bodyClassTokens(text(form, "bodyClass") || document.bodyClass);
  if (id) await recordTemplateVersion(id);
  const saved = await saveTemplate({ id: id || undefined, title: text(form, "title") || "Template", instances: document.instances, bodyClass: document.bodyClass, summary: summaryFromForm(form) });
  redirect(`/admin/templates/${saved}?saved=1`);
}

export async function createTemplateAction() {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit templates.");
  const source = await getTemplateBySlug("start");
  const id = await saveTemplate({
    title: "New template",
    instances: source?.instances || [],
    bodyClass: source?.body_class || "",
  });
  redirect(`/admin/templates/${id}`);
}

export async function savePageAsTemplateAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit templates.");
  const pageId = text(form, "id");
  await redirectUnlessAuthoredPage(person.id, pageId);
  const page = await getPage(pageId);
  if (!page) throw new Error("That page was not found.");
  const document = readPageDocument(page.sections_json ? String(page.sections_json) : null);
  const title = text(form, "templateName");
  if (!title) redirect(`/admin/pages/${page.id}?error=${encodeURIComponent("A template name is required.")}`);
  const id = await saveTemplate({
    title,
    instances: document?.instances || [],
    bodyClass: document?.bodyClass || String(page.body_class || ""),
    kindKey: String(page.kind_key || "page"),
    summary: readSummary(page.summary_json ? String(page.summary_json) : ""),
  });
  redirect(`/admin/templates/${id}`);
}

export async function archiveTemplateAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit templates.");
  try {
    await archiveTemplate(text(form, "id"));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That template was not archived.";
    redirect(`/admin/templates?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/templates");
}

export async function deleteTemplateAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("records.purge") && !caps.has("pages.draft")) throw new Error("You cannot delete templates.");
  try {
    await deleteTemplate(text(form, "id"));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That template was not deleted.";
    redirect(`/admin/templates?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/templates");
}

export async function resetDocumentAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit this.");
  const kind = text(form, "resetKind");
  const id = text(form, "id");
  const document = readPageDocument(String(form.get("instancesJson") || ""));
  if (!document) redirect(kind === "template" ? `/admin/templates/${id}` : `/admin/pages/${id}`);
  const defaults = await listModuleDefaults();
  const mode = text(form, "resetMode");
  const names = form.getAll("resetInstance").map(String);
  if (kind === "page") await redirectUnlessAuthoredPage(person.id, id);
  if (kind === "template") {
    await recordTemplateVersion(id);
    const next = mode === "all"
      ? { ...document, bodyClass: "", instances: document.instances.map((item) => resetInstanceToDefault(item, defaults)) }
      : { ...document, instances: resetTabs(document.instances, names, tabsOf(form), [], defaults) };
    await saveTemplate({ id, title: text(form, "title") || "Template", instances: next.instances, bodyClass: next.bodyClass });
    redirect(`/admin/templates/${id}`);
  }
  await recordPageVersion(id, "saved");
  const page = await getPage(id);
  if (!page) redirect(`/admin/pages/${id}`);
  const currentId = String(page.template_id || "");
  const choice = mode === "all"
    ? acceptedResetTemplate(currentId, await templateIdsForKind(String(page.kind_key || "page")), text(form, "resetTemplate"))
    : currentId;
  const template = choice ? await getTemplate(choice) : null;
  if (mode === "all" && !template) redirect(`/admin/pages/${id}?error=${encodeURIComponent("Choose a template for this type.")}`);
  const next = mode === "all" && template
    ? { v: 2 as const, ...resetAll(template.instances, template.body_class) }
    : { ...document, instances: resetTabs(document.instances, names, tabsOf(form), template?.instances || [], defaults) };
  await updatePageDraft(id, {
    sections_json: JSON.stringify(next),
    body_class: next.bodyClass,
    ...(mode === "all" && template ? { template_id: template.id } : {}),
  });
  redirect(`/admin/pages/${id}`);
}
