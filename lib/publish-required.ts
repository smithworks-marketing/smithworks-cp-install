import { readPageDocument } from "@/lib/page-instances";
import { readTags } from "@/lib/page-tags";
import { query } from "@/lib/data/db";

export type PublishTab = "summary" | "meta" | "access" | "content";
export type ModuleTab = "content" | "layout" | "style";

export type PublishNeed = {
  need: string;
  message: string;
  tab: PublishTab;
  fieldId: string;
  moduleId?: string;
  moduleTab?: ModuleTab;
};

export type ModulePublishField = {
  module: string;
  field: string;
  tab: ModuleTab;
  label: string;
  empty: (settings: Record<string, unknown>) => boolean;
};

// A later module field is added here. The control uses data-publish-required with that field name.
// Form visitor required fields are not page Publish fields and do not belong on this list.
export const MODULE_PUBLISH_FIELDS: ModulePublishField[] = [];

export function textEmpty(value: unknown) {
  return !String(value || "").trim();
}

export function tagsEmpty(value: unknown) {
  return readTags(value == null ? "" : String(value)).length === 0;
}

export function tagsFromBox(value: string) {
  return readTags(value.split(","));
}

export async function kindRequiresTags(kindKey: string) {
  const rows = await query<Array<{ require_tags: number | string | null }>>(
    "SELECT require_tags FROM content_kinds WHERE kind_key = ?",
    [kindKey],
  );
  return Number(rows[0]?.require_tags || 0) === 1;
}

export function missingPublishFields(page: Record<string, unknown>, requireTags: boolean): PublishNeed[] {
  const missing: PublishNeed[] = [];
  if (requireTags && tagsEmpty(page.tags_json)) {
    missing.push({
      need: "tags",
      message: "Tags are required before publishing.",
      tab: "summary",
      fieldId: "page-tags",
    });
  }
  if (textEmpty(page.title)) {
    missing.push({
      need: "title",
      message: "A page title is required before publishing.",
      tab: "meta",
      fieldId: "title",
    });
  }
  if (textEmpty(page.meta_description)) {
    missing.push({
      need: "meta",
      message: "A meta description is required before publishing.",
      tab: "meta",
      fieldId: "meta",
    });
  }
  const document = readPageDocument(page.sections_json ? String(page.sections_json) : null);
  for (const instance of document?.instances || []) {
    const settings = instance.settings && typeof instance.settings === "object"
      ? instance.settings as Record<string, unknown>
      : {};
    for (const field of MODULE_PUBLISH_FIELDS.filter((item) => item.module === instance.module)) {
      if (!field.empty(settings)) continue;
      missing.push({
        need: `module:${instance.machineName}:${field.field}`,
        message: `${field.label} is required before publishing.`,
        tab: "content",
        fieldId: field.field,
        moduleId: instance.machineName,
        moduleTab: field.tab,
      });
    }
  }
  return missing;
}

export async function pagePublishMissing(page: Record<string, unknown>) {
  const requireTags = await kindRequiresTags(String(page.kind_key || "page"));
  return missingPublishFields(page, requireTags);
}

export function publishNeedTab(need: string): PublishTab | "" {
  if (need === "tags") return "summary";
  if (need === "title" || need === "meta") return "meta";
  if (need === "access") return "access";
  if (need.startsWith("module:")) return "content";
  return "";
}

export const TITLE_SAVE_MESSAGE = "A page title is required.";

export function isPublishRequiredMessage(message: string) {
  return /required before publishing/i.test(message);
}

export function isRequiredFieldMessage(message: string) {
  return isPublishRequiredMessage(message) || message === TITLE_SAVE_MESSAGE;
}

export function publishBannerMessages(missing: PublishNeed[]) {
  return missing.map((item) => item.message);
}
