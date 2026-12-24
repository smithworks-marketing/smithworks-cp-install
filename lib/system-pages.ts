import { blankPaint, type HeroPaint } from "@/lib/hero";
import { makeInstance, readPageDocument, type PageDocument } from "@/lib/page-instances";
import { couldNotLoadRichText, notFoundRichText, richTextContent } from "@/lib/rich-text";
import { readTryAgain, TRY_AGAIN_START, type TryAgain } from "@/lib/try-again";

export const SYSTEM_TEMPLATES = [
  { key: "login", label: "Sign in" },
  { key: "not-found", label: "Page not found" },
  { key: "could-not-load", label: "Page could not load" },
  { key: "account", label: "Account" },
  { key: "dashboard", label: "Dashboard" },
  { key: "search", label: "Search" },
  { key: "support", label: "Support" },
  { key: "reset", label: "Reset password" },
  { key: "invite", label: "Invitation" },
] as const;

export const NOT_FOUND_BODY = "<h1>Page not found</h1><p>That address does not have a published page.</p>";

export type ChromeModule = { enabled: boolean; moduleId: string; moduleClass: string };

const ROOTS: Record<string, string> = {
  login: "login",
  account: "account",
  dashboard: "dashboard",
  search: "search",
  support: "support",
};

export function systemTemplateKey(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "reset" && parts.length === 2) return "reset";
  if (parts[0] === "invite" && parts.length === 2) return "invite";
  if (parts.length === 1 && ROOTS[parts[0]]) return ROOTS[parts[0]];
  return "";
}

function token(value: unknown, pattern: RegExp) {
  return String(value || "").trim().split(/\s+/).filter((part) => pattern.test(part)).join(" ");
}

export function chromeModule(value: unknown): ChromeModule {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    enabled: row.enabled !== false,
    moduleId: token(row.moduleId, /^[A-Za-z][A-Za-z0-9_-]*$/).split(" ")[0] || "",
    moduleClass: token(row.moduleClass, /^[A-Za-z0-9_-]+$/),
  };
}

export function readChrome(raw: string | null): ChromeModule {
  if (!raw) return chromeModule({});
  try {
    return chromeModule(JSON.parse(raw));
  } catch {
    return chromeModule({});
  }
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function stampModule(html: string, tag: "header" | "footer", chrome: ChromeModule) {
  if (!chrome.enabled || !html) return "";
  return html.replace(new RegExp(`<${tag}([^>]*)>`), (_match, attrs: string) => {
    let next = attrs;
    if (chrome.moduleId && !/\sid\s*=/.test(next)) next += ` id="${escapeAttr(chrome.moduleId)}"`;
    if (chrome.moduleClass) {
      if (/class\s*=\s*"/.test(next)) next = next.replace(/class\s*=\s*"/, `class="${escapeAttr(chrome.moduleClass)} `);
      else next += ` class="${escapeAttr(chrome.moduleClass)}"`;
    }
    return `<${tag}${next}>`;
  });
}

function richDocument(content: ReturnType<typeof notFoundRichText>): PageDocument {
  return { v: 2, bodyClass: "", instances: [makeInstance("rich-text", content, [])] };
}

function savedSystemPage(raw: string | null, fallbackTitle: string, fallbackContent: ReturnType<typeof notFoundRichText>, legacyBody = "") {
  const fallback = { title: fallbackTitle, document: richDocument(fallbackContent) };
  if (!raw) return fallback;
  try {
    const value = JSON.parse(raw) as { title?: unknown; body?: unknown; richText?: unknown; document?: unknown };
    const title = String(value.title || fallback.title).replace(/<[^>]*>/g, "").trim().slice(0, 255) || fallback.title;
    const saved = value.document && typeof value.document === "object" ? readPageDocument(JSON.stringify(value.document)) : null;
    if (saved) return { title, document: saved };
    if (value.richText && typeof value.richText === "object") {
      return { title, document: { v: 2 as const, bodyClass: "", instances: [makeInstance("rich-text", value.richText, [])] } };
    }
    if (typeof value.body === "string" && value.body.trim() && value.body !== legacyBody) {
      const richText = structuredClone(fallbackContent);
      richText.headings = [];
      richText.text = value.body;
      return { title, document: { v: 2 as const, bodyClass: "", instances: [makeInstance("rich-text", richText, [])] } };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function notFoundPage(raw: string | null) {
  return savedSystemPage(raw, "Page not found", notFoundRichText(), NOT_FOUND_BODY);
}

export function couldNotLoadPage(raw: string | null) {
  const page = savedSystemPage(raw, "This page could not load", couldNotLoadRichText());
  if (!raw) return { ...page, tryAgain: TRY_AGAIN_START };
  try {
    const value = JSON.parse(raw) as { tryAgain?: unknown };
    return { ...page, tryAgain: readTryAgain(value.tryAgain) };
  } catch {
    return { ...page, tryAgain: TRY_AGAIN_START };
  }
}

export function parseNotFound(raw: string | null) {
  const page = notFoundPage(raw);
  const rich = page.document.instances.find((item) => item.module === "rich-text");
  return { title: page.title, richText: rich ? richTextContent(rich.settings) : notFoundRichText() };
}

export function notFoundPayload(title: string, document: PageDocument) {
  return JSON.stringify({ title, document: { v: 2, bodyClass: document.bodyClass, instances: document.instances } });
}

export function couldNotLoadPayload(title: string, document: PageDocument, tryAgain: TryAgain) {
  return JSON.stringify({ title, document: { v: 2, bodyClass: document.bodyClass, instances: document.instances }, tryAgain: readTryAgain(tryAgain) });
}

function plainWash(paint: HeroPaint) {
  return paint.brand === "primary" && paint.opacity === "20" ? blankPaint() : paint;
}

export function notFoundForDisplay(raw: string | null, text?: string) {
  const stored = notFoundPage(raw);
  const document = structuredClone(stored.document);
  let replaced = false;
  for (const instance of document.instances) {
    if (instance.module !== "rich-text") continue;
    const settings = richTextContent(instance.settings);
    settings.background = plainWash(settings.background);
    settings.overlay = plainWash(settings.overlay);
    if (text && !replaced) {
      settings.text = text;
      replaced = true;
    }
    instance.settings = { ...settings, moduleId: instance.anchor || instance.machineName };
  }
  if (text && !replaced) {
    const richText = notFoundRichText();
    richText.headings = [];
    richText.text = text;
    document.instances.unshift(makeInstance("rich-text", richText, document.instances));
  }
  const shown = document.instances.find((item) => item.module === "rich-text");
  return {
    title: stored.title,
    document,
    richText: shown ? richTextContent(shown.settings) : notFoundRichText(),
  };
}
