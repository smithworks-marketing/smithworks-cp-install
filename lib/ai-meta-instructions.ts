import { SUMMARY_TEXT_LIMIT, summaryTextHtml, summaryTextLength } from "@/lib/page-summary";

export const META_DESCRIPTION_LIMIT = 155;
const AI_APOLOGY = "Sorry, this could not be written. Contact your system admin if this continues.";

export const TITLE_LIMIT = 60;
export const PURPOSE_LIMIT = 160;
export const SECTION_TEXT_LIMIT = 700;
export const INTRODUCTION_LIMIT = 800;
export const SECTION_LIMIT = 8;

export type InstructionSection = {
  id: string;
  title: string;
  purpose: string;
  body: string;
};

export const STARTER_INTRODUCTION = "<p>Write the summary and the meta description in a clear voice: conversational, authoritative, practical, and subtly optimistic. Say what this page is, in complete sentences, using only the facts on the page. The meta description is one or two sentences, from 130 to 155 characters, counting spaces and punctuation. The summary is the listing text, up to 500 characters, in the same voice. It can say a little more. It still describes this page. Clarity beats cleverness. Do not stuff keywords, and do not promise anything the page does not say.</p>";

export const STARTER_SECTIONS: InstructionSection[] = [
  {
    id: "brand-voice",
    title: "Brand voice",
    purpose: "How the description should sound.",
    body: "<p>Sound like a person who knows the subject. Be conversational, authoritative, practical, and subtly optimistic. Use you when the page is advising the reader. Use I only when the page speaks in the first person. Write complete sentences and name the subject. A service page can be direct. A story or an article can be a little more narrative. The description should be specific enough that it would not fit an unchanged page on another site.</p>",
  },
  {
    id: "brand-style",
    title: "Brand style",
    purpose: "Words, names, and patterns to keep or leave out.",
    body: "<p>Use sentence case. Do not use all caps for emphasis. Do not use emojis. Use a name only when the page uses it, and capitalize it the way the page does. Do not open with This page, Discover, Let's dive in, or In today's. Do not stack labels or write a fragment. Do not repeat the same sentence opening.</p>",
  },
  {
    id: "meta-guidelines",
    title: "Meta description guidelines",
    purpose: "The length and the job of the meta description and the summary.",
    body: "<p>The meta description is 130 to 155 characters, including spaces and punctuation. 155 is the maximum. One or two complete sentences. It says what this page is and matches the page. The summary is 500 characters or fewer, in the same voice, and it can add a little more of what the page says. Do not stuff keywords. If the description promises something the page does not deliver, rewrite it.</p>",
  },
  {
    id: "never",
    title: "Never do this",
    purpose: "Claims and habits that are not allowed.",
    body: "<ul><li>Never invent a fact, a statistic, a quote, a rating, a client outcome, or a promise.</li><li>Use only information that appears on the page.</li><li>Never call something current, recent, latest, or new unless the page says so.</li><li>Never use a description that could sit on another site unchanged.</li><li>Never open with This page or Discover.</li></ul>",
  },
  {
    id: "checklist",
    title: "Checklist before presenting",
    purpose: "What has to be true before the recommendation is shown.",
    body: "<ul><li>The meta description is 155 characters or fewer, and at least 130 when the page supports it.</li><li>The summary is 500 characters or fewer.</li><li>Every fact appears on the page.</li><li>The sentences are complete.</li><li>The voice is practical and specific to this page.</li></ul>",
  },
];

const OPENING_INTRODUCTION = "<p>This extension recommends a summary and a meta description from the words on the page. Use only facts that appear on the page.</p>";

const NAMED_INTRODUCTION = "<p>Write the summary and the meta description in the Smithworks voice: conversational, authoritative, practical, and subtly optimistic. Say what this page is, in complete sentences, using only the facts on the page. The meta description is one or two sentences, from 130 to 155 characters, counting spaces and punctuation. The summary is the listing text, up to 500 characters, in the same voice. It can say a little more. It still describes this page. Clarity beats cleverness. Do not stuff keywords, and do not promise anything the page does not say.</p>";

export function isOpeningTraining(introduction: string, sections: InstructionSection[]) {
  const opening = introduction === OPENING_INTRODUCTION && sections.length === 4 && sections[0]?.id === "brand-voice" && sections[0].body.startsWith("<p>Write in complete sentences.");
  const named = introduction === NAMED_INTRODUCTION && sections.length === 5 && sections[0]?.body.includes("Corey Smith's voice") && sections.some((section) => section.body.includes("sounds like Smithworks"));
  return opening || named;
}

const SKIP_KEYS = new Set([
  "photo", "image", "outer", "inner", "background", "overlay", "buttons", "href", "link", "style", "color", "hex",
]);

export function readTraining(value: unknown) {
  const parsed = trainingFrom(value);
  if (!parsed.kept) return { introduction: STARTER_INTRODUCTION, sections: STARTER_SECTIONS.map((section) => ({ ...section })) };
  return { introduction: parsed.introduction || STARTER_INTRODUCTION, sections: parsed.sections.length ? parsed.sections : STARTER_SECTIONS.map((section) => ({ ...section })) };
}

export function checkTraining(value: unknown) {
  const parsed = trainingFrom(value);
  if (!parsed.kept) return "Add an introduction and at least one instruction section.";
  if (parsed.overflow) return "Eight sections is the limit.";
  if (!parsed.introduction) return "The introduction needs text.";
  if (!parsed.sections.length) return "Add at least one instruction section.";
  if (parsed.incomplete) return "Each section needs a title, a purpose, and text.";
  return "";
}

export function instructionText(html: string) {
  return decodeText(String(html || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

export function pageExcerpt(input: { title: string; kind: string; sectionsJson?: string | null }) {
  const lines = [`Title: ${clip(input.title, 200)}`, `Content type: ${clip(input.kind, 80) || "page"}`];
  const seen = new Set<string>();
  collectText(safeJson(input.sectionsJson), "", seen, lines);
  return lines.join("\n").slice(0, 3500);
}

export type DescriptionTarget = "summary" | "meta";

export function descriptionPrompt(input: { title: string; kind: string; sectionsJson?: string | null; introduction: string; sections: InstructionSection[]; target: DescriptionTarget }) {
  const index = input.sections.map((section) => `- ${section.title}: ${section.purpose}`).join("\n");
  const pages = input.sections.map((section) => `# ${section.title}\n${section.purpose}\n${instructionForModel(section.body)}`).join("\n\n");
  const job = input.target === "summary" ? "You write a page summary." : "You write a meta description.";
  const reply = input.target === "summary"
    ? "Return only JSON with one string field, summary. Do not add any other text."
    : "Return only JSON with one string field, meta. Do not add any other text.";
  return [
    job,
    instructionForModel(input.introduction),
    "",
    "Index",
    index,
    "",
    pages,
    "",
    "Page",
    pageExcerpt(input),
    "",
    reply,
  ].join("\n");
}

export function rewriteMetaPrompt(over: string) {
  const text = over.replace(/\s+/g, " ").trim();
  return [
    `This meta description is ${text.length} characters.`,
    "Rewrite it so it is 140 characters or fewer. 155 is the hard maximum.",
    "Delete words until it fits. Do not add new facts. Keep complete sentences.",
    text,
    "Return only JSON with one string field, meta. Count the characters in that string before you reply.",
  ].join("\n");
}

export function parseDescriptionReply(raw: string, target: DescriptionTarget) {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(raw.slice(start, end + 1)) as { summary?: unknown; meta?: unknown };
    const summary = typeof value.summary === "string" ? value.summary.replace(/\s+/g, " ").trim() : "";
    const meta = typeof value.meta === "string" ? value.meta.replace(/\s+/g, " ").trim() : "";
    if (target === "summary") return summary ? { summary, meta: "" } : null;
    return meta ? { summary: "", meta } : null;
  } catch {
    return null;
  }
}

export function characterCount(remaining: number) {
  if (remaining < 0) return `${Math.abs(remaining)} characters over`;
  return `${remaining} characters remaining`;
}

export function metaAcceptable(meta: string) {
  const text = meta.replace(/\s+/g, " ").trim();
  return text.length > 0 && text.length <= META_DESCRIPTION_LIMIT;
}

export function summaryFromRecommendation(text: string) {
  const plain = text.replace(/\s+/g, " ").trim();
  if (!plain || plain.length > SUMMARY_TEXT_LIMIT) return "";
  const safe = plain.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = summaryTextHtml(`<p>${safe}</p>`);
  return summaryTextLength(html) <= SUMMARY_TEXT_LIMIT ? html : "";
}

export function friendlyAiFailure(error: unknown) {
  const raw = error instanceof Error ? error.message : "";
  const cleaned = raw.replace(/sk-[A-Za-z0-9_-]+/g, "").replace(/xai-[A-Za-z0-9_-]+/g, "").replace(/Bearer\s+\S+/gi, "").replace(/\s+/g, " ").trim();
  if (/timeout|timed out|aborted/i.test(cleaned)) return "Sorry, this took too long and was stopped. Contact your system admin if this continues.";
  if (!cleaned || cleaned.length > 160) return AI_APOLOGY;
  const sentence = /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
  return `Sorry. ${sentence} Contact your system admin if this continues.`;
}

function clip(value: unknown, max: number) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

const INSTRUCTION_TAGS = new Set(["p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li", "a"]);

export function safeInstructionHref(value: string) {
  const href = value.trim();
  if (/^https:\/\/[^\s<>"]+$/i.test(href) || /^http:\/\/[^\s<>"]+$/i.test(href) || /^mailto:[^\s<>"]+$/i.test(href)) return href;
  return "";
}

export function cleanInstructionHtml(raw: string, max: number) {
  const open: string[] = [];
  let out = "";
  let count = 0;
  const source = String(raw || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  const pattern = /<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    if (match[3]) {
      const piece = decodeText(match[3]).replace(/\s+/g, " ");
      const room = max - count;
      if (room <= 0 || !piece) continue;
      const taken = piece.slice(0, room);
      count += taken.length;
      out += escapeText(taken);
      continue;
    }
    const tag = match[1].toLowerCase();
    if (!INSTRUCTION_TAGS.has(tag)) continue;
    const closing = match[0].startsWith("</");
    if (tag === "br") {
      if (!closing && count < max) out += "<br>";
      continue;
    }
    if (closing) {
      if (!open.includes(tag)) continue;
      while (open.length && open[open.length - 1] !== tag) out += `</${open.pop()}>`;
      open.pop();
      out += `</${tag}>`;
      continue;
    }
    if (tag === "a") {
      const href = safeInstructionHref((match[2] || "").match(/href\s*=\s*["']([^"']+)["']/i)?.[1] || "");
      if (!href) continue;
      open.push("a");
      out += `<a href="${escapeText(href)}">`;
      continue;
    }
    open.push(tag);
    out += `<${tag}>`;
  }
  while (open.length) out += `</${open.pop()}>`;
  return out.replace(/<(p|ul|ol|li|b|strong|i|em|u|a)>\s*<\/\1>/gi, "").trim();
}

function trainingFrom(value: unknown) {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const kept = typeof raw.introduction === "string" || Array.isArray(raw.sections);
  const introduction = cleanInstructionHtml(String(raw.introduction || ""), INTRODUCTION_LIMIT);
  const source = Array.isArray(raw.sections) ? raw.sections : [];
  const overflow = source.length > SECTION_LIMIT;
  let incomplete = false;
  const sections: InstructionSection[] = [];
  for (const item of source.slice(0, SECTION_LIMIT)) {
    if (!item || typeof item !== "object") {
      incomplete = true;
      continue;
    }
    const row = item as Record<string, unknown>;
    const title = clip(row.title, TITLE_LIMIT);
    const purpose = clip(row.purpose, PURPOSE_LIMIT);
    const body = cleanInstructionHtml(String(row.body || ""), SECTION_TEXT_LIMIT);
    if (!title || !purpose || !instructionText(body)) {
      incomplete = true;
      continue;
    }
    const id = /^[a-z0-9-]{1,64}$/.test(String(row.id || "")) ? String(row.id) : title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64) || "section";
    sections.push({ id, title, purpose, body });
  }
  return { kept, introduction, sections, overflow, incomplete };
}

function instructionForModel(html: string) {
  return cleanInstructionHtml(html, INTRODUCTION_LIMIT)
    .replace(/<ul>([\s\S]*?)<\/ul>/gi, (_match, inner: string) => `\n${inner.replace(/<li>/gi, "\n- ").replace(/<\/li>/gi, "")}`)
    .replace(/<ol>([\s\S]*?)<\/ol>/gi, (_match, inner: string) => {
      let number = 0;
      return `\n${inner.replace(/<li>/gi, () => `\n${++number}. `).replace(/<\/li>/gi, "")}`;
    })
    .replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/gi, (_match, href: string, text: string) => `${text} (${href})`)
    .replace(/<(b|strong)>([\s\S]*?)<\/\1>/gi, (_match, _tag, text: string) => `**${text}**`)
    .replace(/<(i|em)>([\s\S]*?)<\/\1>/gi, (_match, _tag, text: string) => `*${text}*`)
    .replace(/<u>([\s\S]*?)<\/u>/gi, (_match, text: string) => text)
    .replace(/<\/?p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function escapeText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function decodeText(value: string) {
  return value.replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function safeJson(raw: string | null | undefined) {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function collectText(value: unknown, key: string, seen: Set<string>, lines: string[]) {
  if (SKIP_KEYS.has(key) || lines.join("\n").length >= 3400) return;
  if (typeof value === "string") {
    if (key !== "text" && key !== "introduction") return;
    const text = value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (text.length < 2 || seen.has(text)) return;
    seen.add(text);
    lines.push(text.slice(0, 600));
    return;
  }
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectText(item, key, seen, lines);
    return;
  }
  for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) collectText(child, childKey, seen, lines);
}
