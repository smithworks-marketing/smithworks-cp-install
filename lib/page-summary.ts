import sanitizeHtml from "sanitize-html";

export const SUMMARY_TEXT_LIMIT = 500;

export type SummarySource = "custom" | "module" | "meta" | "default";

export type SummarySlot = {
  source: SummarySource;
  custom: string;
  module: string;
  field: string;
};

export type PageSummary = {
  title: SummarySlot;
  image: SummarySlot;
  text: SummarySlot;
};

export type SummaryInstance = {
  machineName: string;
  module: string;
  label: string;
  settings: Record<string, unknown>;
};

export type SummaryOption = {
  value: string;
  group: string;
  label: string;
};

const FIELD = /^(?:headings\.\d{1,2}|text|image|mediaFile|photo|cards\.\d{1,2}\.(?:image|text|headings\.\d{1,2}))$/;
const MACHINE = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/;

const emptySlot = (): SummarySlot => ({ source: "custom", custom: "", module: "", field: "" });

export const emptySummary = (): PageSummary => ({ title: emptySlot(), image: emptySlot(), text: emptySlot() });

function clip(value: unknown, limit: number) {
  return String(value || "").slice(0, limit);
}

function readSlot(value: unknown, allowMeta: boolean, limit: number, allowDefault = false): SummarySlot {
  const slot = emptySlot();
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const row = value as Partial<SummarySlot>;
    slot.source = row.source === "module" || (allowMeta && row.source === "meta") || (allowDefault && row.source === "default") ? row.source : "custom";
    slot.custom = clip(row.custom, limit);
    slot.module = clip(row.module, 64);
    slot.field = clip(row.field, 80);
  } else {
    slot.custom = clip(value, limit);
  }
  if (slot.source === "module" && (!MACHINE.test(slot.module) || !FIELD.test(slot.field))) return { ...emptySlot(), custom: slot.custom };
  return slot;
}

export function summaryChoice(slot: SummarySlot) {
  if (slot.source === "meta") return "meta";
  if (slot.source === "default") return "default";
  if (slot.source === "module") return `${slot.module}|${slot.field}`;
  return "custom";
}

export function applySummaryTextChoice(summary: PageSummary, choice: string): PageSummary {
  const text = choiceFrom(choice, true);
  return { ...summary, text: { ...text, custom: summary.text.custom } };
}

export function applySummaryTextBody(summary: PageSummary, html: string): PageSummary {
  return { ...summary, text: { source: "custom", custom: summaryTextHtml(html), module: "", field: "" } };
}

export function summaryTextIsMissing(summary: PageSummary, instances: SummaryInstance[], meta = "") {
  return summaryTextLength(resolveSummary(summary, instances, meta).text) === 0;
}

export function readSummary(raw: string | null | undefined): PageSummary {
  const summary = emptySummary();
  if (!raw) return summary;
  try {
    const parsed = JSON.parse(raw) as Partial<PageSummary> & { imageId?: string; textSource?: string };
    summary.title = readSlot(parsed.title, false, 255);
    summary.image = readSlot(parsed.image && typeof parsed.image === "object" ? parsed.image : parsed.imageId, false, 64, true);
    summary.text = readSlot(parsed.text, true, 5000);
    if (typeof parsed.text !== "object" && parsed.textSource === "meta") summary.text.source = "meta";
    summary.text.custom = summaryTextHtml(summary.text.custom);
  } catch {
    return emptySummary();
  }
  return summary;
}

function choiceFrom(raw: string, allowMeta: boolean, allowDefault = false) {
  if (raw === "custom" || (allowMeta && raw === "meta") || (allowDefault && raw === "default")) return { source: raw as SummarySource, module: "", field: "" };
  const split = raw.indexOf("|");
  if (split < 1) return { source: "custom" as const, module: "", field: "" };
  const module = raw.slice(0, split);
  const field = raw.slice(split + 1);
  if (!MACHINE.test(module) || !FIELD.test(field)) return { source: "custom" as const, module: "", field: "" };
  return { source: "module" as const, module, field };
}

export function summaryFromForm(form: FormData): PageSummary {
  const title = choiceFrom(String(form.get("summaryTitleChoice") || "custom"), false);
  const image = choiceFrom(String(form.get("summaryImageChoice") || "custom"), false, true);
  const text = choiceFrom(String(form.get("summaryTextChoice") || form.get("summaryTextSource") || "custom"), true);
  return {
    title: { ...title, custom: clip(form.get("summaryTitle"), 255) },
    image: { ...image, custom: clip(form.get("summaryImage"), 64) },
    text: { ...text, custom: summaryTextHtml(String(form.get("summaryText") || "")) },
  };
}

function decodeText(value: string) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function encodeText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function summaryTextLength(html: string) {
  return decodeText(String(html || "").replace(/<[^>]+>/g, "")).length;
}

export function summaryTextHtml(value: string, limit = SUMMARY_TEXT_LIMIT) {
  const prepared = String(value || "")
    .replace(/<div\b[^>]*>/gi, "<p>")
    .replace(/<\/div>/gi, "</p>")
    .replace(/<br\s*\/?>/gi, "</p><p>");
  const clean = sanitizeHtml(prepared, {
    allowedTags: ["p", "strong", "em", "u", "b", "i"],
    allowedAttributes: {},
    transformTags: {
      b: "strong",
      i: "em",
      h1: "p",
      h2: "p",
      h3: "p",
      h4: "p",
      h5: "p",
      h6: "p",
      li: "p",
      blockquote: "p",
    },
  });
  let count = 0;
  let paragraphs = 0;
  let out = "";
  const open: string[] = [];
  const pattern = /<\/?([a-z0-9]+)[^>]*>|[^<]+/gi;
  for (const match of clean.matchAll(pattern)) {
    if (match[1]) {
      const tag = match[1].toLowerCase();
      if (match[0].startsWith("</")) {
        const index = open.lastIndexOf(tag);
        if (index >= 0) {
          while (open.length > index) out += `</${open.pop()}>`;
        }
        continue;
      }
      if (tag === "p" && paragraphs >= 20) continue;
      if (tag === "p") paragraphs += 1;
      if (count >= limit && tag !== "p") continue;
      open.push(tag);
      out += `<${tag}>`;
      continue;
    }
    const room = limit - count;
    if (room <= 0) continue;
    const piece = decodeText(match[0]).slice(0, room);
    count += piece.length;
    out += encodeText(piece);
  }
  while (open.length) out += `</${open.pop()}>`;
  const text = out.replace(/<p>\s*<\/p>/g, "").trim();
  if (!summaryTextLength(text)) return "";
  return text.startsWith("<p>") ? text : `<p>${text}</p>`;
}

function words(value: unknown) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function named(label: string, value: unknown) {
  const text = words(value);
  return text ? `${label}: ${text.slice(0, 40)}` : label;
}

function rows(value: unknown) {
  return Array.isArray(value) ? value : [];
}

function record(value: unknown) {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function option(machine: string, group: string, field: string, label: string): SummaryOption {
  return { value: `${machine}|${field}`, group, label };
}

function headings(machine: string, group: string, value: unknown, prefix: string) {
  const list = rows(value);
  const count = Math.min(Math.max(list.length, 1), 20);
  return Array.from({ length: count }, (_, index) => option(
    machine,
    group,
    `${prefix}headings.${index}`,
    named(list.length > 1 ? `Heading ${index + 1}` : "Heading", record(list[index]).text),
  ));
}

function fieldValue(settings: Record<string, unknown>, field: string): unknown {
  let current: unknown = settings;
  for (const part of field.split(".")) {
    if (!current || typeof current !== "object") return "";
    current = Array.isArray(current) ? current[Number(part)] : (current as Record<string, unknown>)[part];
  }
  if (current && typeof current === "object" && "text" in current) return (current as { text?: unknown }).text;
  return current;
}

function slotValue(slot: SummarySlot, instances: SummaryInstance[], meta: string) {
  if (slot.source === "meta") return meta;
  if (slot.source !== "module") return slot.custom;
  const instance = instances.find((item) => item.machineName === slot.module);
  if (!instance) return "";
  return String(fieldValue(instance.settings, slot.field) || "");
}

export function resolveSummary(summary: PageSummary, instances: SummaryInstance[], meta = "") {
  const imageDefault = summary.image.source === "default";
  const image = imageDefault ? "" : slotValue(summary.image, instances, "").trim();
  return {
    title: slotValue(summary.title, instances, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    imageId: /^[A-Za-z0-9_-]{8,64}$/.test(image) ? image : "",
    imageDefault,
    text: summaryTextHtml(slotValue(summary.text, instances, meta)),
  };
}

export function featuredImageId(imageId: string, imageDefault: boolean, siteDefault: string) {
  if (!imageDefault) return imageId;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(siteDefault) ? siteDefault : "";
}

export function summaryChoices(instances: SummaryInstance[]) {
  const title: SummaryOption[] = [];
  const image: SummaryOption[] = [];
  const text: SummaryOption[] = [];
  for (const instance of instances) {
    if (!["hero", "cards", "rich-text", "media", "recipe"].includes(instance.module) || !MACHINE.test(instance.machineName)) continue;
    const group = instance.label.trim() || instance.machineName;
    const settings = record(instance.settings);
    if (instance.module === "recipe") {
      image.push(option(instance.machineName, group, "photo", "Photo"));
      continue;
    }
    title.push(...headings(instance.machineName, group, settings.headings, ""));
    image.push(option(instance.machineName, group, "image", "Background image"));
    text.push(option(instance.machineName, group, "text", named("Text", settings.text)));
    if (instance.module === "media") image.push(option(instance.machineName, group, "mediaFile", "File"));
    if (instance.module !== "cards") continue;
    const cards = rows(settings.cards);
    const count = Math.min(Math.max(cards.length, 1), 20);
    for (let index = 0; index < count; index += 1) {
      const card = record(cards[index]);
      const name = words(card.name) || `Card ${index + 1}`;
      const prefix = `cards.${index}.`;
      title.push(...headings(instance.machineName, group, card.headings, prefix).map((item) => ({ ...item, label: `${name}, ${item.label}` })));
      image.push(option(instance.machineName, group, `${prefix}image`, `${name}, Image`));
      text.push(option(instance.machineName, group, `${prefix}text`, named(name, card.text)));
    }
  }
  return { title, image, text };
}
