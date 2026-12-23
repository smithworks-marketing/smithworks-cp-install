import { isHeldPageSlug } from "./page-slug";

export const FORM_PROPERTIES = [
  { id: "email", label: "Email" },
  { id: "first_name", label: "First name" },
  { id: "last_name", label: "Last name" },
  { id: "job_title", label: "Job title" },
  { id: "company", label: "Company" },
  { id: "phone", label: "Phone" },
  { id: "cell_phone", label: "Cell phone" },
  { id: "address_1", label: "Street Address" },
  { id: "city", label: "City" },
  { id: "state", label: "State / Province" },
  { id: "postal", label: "Postal code" },
  { id: "country", label: "Country" },
  { id: "website", label: "Website" },
  { id: "picture", label: "Picture" },
  { id: "message", label: "Message" },
] as const;

export const PROPERTY_FIELD_TYPES: Record<string, string> = {
  email: "email",
  first_name: "text",
  last_name: "text",
  job_title: "text",
  company: "text",
  phone: "tel",
  cell_phone: "tel",
  address_1: "text",
  city: "text",
  state: "text",
  postal: "text",
  country: "text",
  website: "text",
  picture: "file",
  message: "textarea",
};

export const FORM_FIELD_TYPES = [
  { id: "text", label: "Text" },
  { id: "email", label: "Email" },
  { id: "tel", label: "Phone" },
  { id: "textarea", label: "Text area" },
  { id: "number", label: "Number" },
  { id: "date", label: "Date" },
  { id: "select", label: "Drop list" },
  { id: "radio", label: "Radio" },
  { id: "checkbox", label: "Checkbox" },
  { id: "file", label: "File" },
] as const;

const TYPE_IDS = new Set<string>(FORM_FIELD_TYPES.map((item) => item.id));
const CHOICE_TYPES = new Set(["select", "radio", "checkbox"]);
const PLACEHOLDER_TYPES = new Set(["text", "email", "tel", "textarea", "number", "date"]);

export function fieldUsesProperty<T extends { property?: string; type: string; options?: string[] }>(
  field: T,
  catalog: ReadonlyArray<{ property_key: string; field_type: string; options: string[] }>,
): T {
  if (!field.property) return field;
  const property = catalog.find((item) => item.property_key === field.property);
  if (!property) return field;
  return { ...field, type: property.field_type, options: property.options };
}

export type FormField = {
  id: string;
  name: string;
  label: string;
  type: string;
  property: string;
  help: string;
  placeholder: string;
  required: boolean;
  options: string[];
};

export type FormSection = {
  id: string;
  lg: 1 | 2;
  md: 1 | 2;
  sm: 1 | 2;
  fields: FormField[];
};

export function formDropMoves(
  sections: Array<{ id: string; fields: Array<{ id: string }> }>,
  drag: { kind: "field" | "section"; id: string },
  spot: { kind: "field" | "section"; sectionId: string; beforeId: string | null },
) {
  if (drag.kind === "section" && spot.kind === "section") {
    const ids = sections.map((section) => section.id);
    const from = ids.indexOf(drag.id);
    if (from < 0) return false;
    let to = spot.beforeId ? ids.indexOf(spot.beforeId) : ids.length;
    if (to < 0) return false;
    if (to > from) to -= 1;
    return from !== to;
  }
  if (drag.kind === "field" && spot.kind === "field") {
    const fromSection = sections.findIndex((section) => section.fields.some((field) => field.id === drag.id));
    const toSection = sections.findIndex((section) => section.id === spot.sectionId);
    if (fromSection < 0 || toSection < 0) return false;
    if (fromSection !== toSection) return true;
    const fields = sections[toSection].fields;
    const from = fields.findIndex((field) => field.id === drag.id);
    let to = spot.beforeId ? fields.findIndex((field) => field.id === spot.beforeId) : fields.length;
    if (from < 0 || to < 0) return false;
    if (to > from) to -= 1;
    return from !== to;
  }
  return false;
}

export type ContactPatch = {
  values: Record<string, string> | null;
  error: string;
};

const SYSTEM_KEYS = new Set<string>(FORM_PROPERTIES.map((item) => item.id));

export function propertyKey(label: string) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return (base || "property").slice(0, 40);
}

function clean(value: unknown, max: number) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function slug(value: string) {
  const base = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (base || "field").slice(0, 40);
}

function resolveProperty(raw: string, allowed?: ReadonlySet<string>) {
  const value = raw === "name" ? "first_name" : raw;
  if (!value) return "";
  if (SYSTEM_KEYS.has(value)) return value;
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(value)) return "";
  if (allowed && !allowed.has(value)) return "";
  return value;
}

function columnCount(value: unknown): 1 | 2 {
  return Number(value) === 2 ? 2 : 1;
}

function sourceSections(raw: unknown) {
  if (Array.isArray(raw)) return [{ id: "section-1", lg: 1 as const, md: 1 as const, sm: 1 as const, rows: raw }];
  if (raw && typeof raw === "object" && Array.isArray((raw as { sections?: unknown }).sections)) {
    const parsed = (raw as { sections: unknown[] }).sections.flatMap((section, index) => {
      if (!section || typeof section !== "object") return [];
      const record = section as Record<string, unknown>;
      return [{
        id: clean(record.id, 80) || `section-${index + 1}`,
        lg: columnCount(record.lg),
        md: columnCount(record.md),
        sm: columnCount(record.sm),
        rows: Array.isArray(record.fields) ? record.fields : [],
      }];
    });
    if (parsed.length) return parsed;
  }
  return [{ id: "section-1", lg: 1 as const, md: 1 as const, sm: 1 as const, rows: [] as unknown[] }];
}

export function readFormFields(raw: unknown, allowed?: readonly string[]): { fields: FormField[]; sections: FormSection[]; error: string } {
  const source = sourceSections(raw);
  const rowCount = source.reduce((sum, section) => sum + section.rows.length, 0);
  if (rowCount > 40) return { fields: [], sections: [{ id: "section-1", lg: 1, md: 1, sm: 1, fields: [] }], error: "A form can have 40 fields." };
  const allowedSet = allowed ? new Set(allowed) : undefined;
  const names = new Set<string>();
  const properties = new Set<string>();
  const seenIds = new Set<string>();
  let missing = false;
  const sections: FormSection[] = source.map((section) => {
    const fields: FormField[] = [];
    section.rows.forEach((row, index) => {
      if (!row || typeof row !== "object") return;
      const record = row as Record<string, unknown>;
      const label = clean(record.label, 200);
      if (!label) return;
      const type = TYPE_IDS.has(String(record.type || "")) ? String(record.type) : "text";
      const requested = String(record.property || "").trim();
      if (requested === "address_2") return;
      const property = resolveProperty(requested, allowedSet);
      if (requested && requested !== "name" && !property) missing = true;
      if (property && properties.has(property)) return;
      if (property) properties.add(property);
      const preferred = property || slug(label);
      let name = preferred;
      let count = 2;
      while (names.has(name)) {
        name = `${preferred}-${count}`;
        count += 1;
      }
      names.add(name);
      let id = clean(record.id, 80) || `field-${index + 1}`;
      let idCount = 2;
      while (seenIds.has(id)) {
        id = `${clean(record.id, 80) || `field-${index + 1}`}-${idCount}`;
        idCount += 1;
      }
      seenIds.add(id);
      const options = CHOICE_TYPES.has(type) && Array.isArray(record.options)
        ? record.options.map((option) => clean(option, 200)).filter(Boolean).slice(0, 30)
        : [];
      fields.push({
        id,
        name,
        label,
        type,
        property,
        help: clean(record.help, 500),
        placeholder: PLACEHOLDER_TYPES.has(type) ? clean(record.placeholder, 200) : "",
        required: record.required !== false,
        options,
      });
    });
    let id = section.id;
    return { id, lg: section.lg, md: section.md, sm: section.sm, fields };
  });
  const sectionIds = new Set<string>();
  for (const section of sections) {
    let id = section.id;
    let count = 2;
    while (sectionIds.has(id)) {
      id = `${section.id}-${count}`;
      count += 1;
    }
    sectionIds.add(id);
    section.id = id;
  }
  let unassigned = false;
  const fields = sections.flatMap((section) => {
    if (section.fields.some((field) => !field.property)) unassigned = true;
    return section.fields;
  });
  const duplicated = source.flatMap((section) => section.rows)
    .filter((row) => row && typeof row === "object")
    .map((row) => resolveProperty(String((row as Record<string, unknown>).property || "").trim(), allowedSet))
    .filter(Boolean);
  const empty = { fields, sections: sections.length ? sections : [{ id: "section-1", lg: 1 as const, md: 1 as const, sm: 1 as const, fields: [] }] };
  if (new Set(duplicated).size !== duplicated.length) return { ...empty, error: "Two fields cannot use the same property." };
  if (missing) return { ...empty, error: "That property is not available." };
  if (unassigned) return { ...empty, error: "Choose a property for each field." };
  return { ...empty, error: "" };
}

export function propertiesReturn(formId: string) {
  return `/admin/properties?form=${formId}`;
}

export function formPropertiesReturn(value: string, formId: string) {
  return value === propertiesReturn(formId) ? value : "";
}

export function readThankYou(path: string) {
  const value = path.trim();
  if (!value) return { thankYou: "message", page: "", parameter: "", url: "" };
  if (/^https?:\/\//i.test(value)) return { thankYou: "url", page: "", parameter: "", url: value };
  const split = value.indexOf("?");
  if (split >= 0) return { thankYou: "parameter", page: value.slice(0, split) || "/", parameter: value.slice(split + 1), url: "" };
  return { thankYou: "page", page: value, parameter: "", url: "" };
}

export function thankYouTarget(input: { kind: string; page: string; parameter: string; url: string }, pages: readonly string[]) {
  const allowed = new Set(pages);
  if (input.kind === "page" || input.kind === "parameter") {
    const page = input.page.trim();
    if (!allowed.has(page)) return { path: "", error: "Choose a published page." };
    if (input.kind === "page") return { path: page, error: "" };
    const query = input.parameter.trim().replace(/^\?/, "");
    if (!query || /[\s#?]/.test(query)) return { path: "", error: "Add a URL parameter, such as source=form." };
    return { path: `${page}?${query}`, error: "" };
  }
  if (input.kind === "url") {
    try {
      const url = new URL(input.url.trim());
      if (url.protocol === "https:" || url.protocol === "http:") return { path: url.toString(), error: "" };
    } catch {
      return { path: "", error: "Use a full URL, starting with https://." };
    }
    return { path: "", error: "Use a full URL, starting with https://." };
  }
  return { path: "", error: "" };
}

export function publicFormRedirect(path: string) {
  const value = path.trim();
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    return "";
  }
  return "";
}

export function contactPatch(fields: FormField[], payload: Record<string, string>): ContactPatch {
  const values: Record<string, string> = {};
  for (const field of fields) {
    if (!field.property) continue;
    values[field.property] = String(payload[field.name] || "").trim();
  }
  const email = values.email || "";
  if (email && !email.includes("@")) return { values: null, error: "Email is required." };
  if (!email.includes("@")) return { values: null, error: "" };
  return { values, error: "" };
}

export function pageAddress(page: { slug?: string | null; is_homepage?: number | string | boolean | null }) {
  if (page.is_homepage === 1 || page.is_homepage === "1" || page.is_homepage === true) return "/";
  const slug = String(page.slug || "").replace(/^\/+/, "");
  if (isHeldPageSlug(slug)) return "";
  return slug ? `/${slug}` : "/";
}
