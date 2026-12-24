import { absoluteEmailUrls, applySiteTokens, siteLogoImage } from "@/lib/site-variables";

export const EMAIL_MODULES = ["email-header", "headers", "rich-text", "media", "buttons", "email-footer"] as const;
export type EmailModule = (typeof EMAIL_MODULES)[number];

export const EMAIL_MODULE_LABELS: Record<EmailModule, string> = {
  "email-header": "Email header",
  headers: "Headers",
  "rich-text": "Rich text",
  media: "Media",
  buttons: "Buttons",
  "email-footer": "Email footer",
};

export type EmailType = {
  id: string;
  name: string;
  summary: string;
  slot: "visitor" | "team" | "";
};

export const EMAIL_TYPES: EmailType[] = [
  { id: "confirmation", name: "Confirmation", summary: "Sent to the person who filled a form, or who asked for a password reset.", slot: "visitor" },
  { id: "notification", name: "Notification", summary: "Sent to the address on the form when someone submits it.", slot: "team" },
];

export type EmailInstance = {
  id: string;
  module: EmailModule;
  settings: Record<string, unknown>;
};

export const PASSWORD_RESET_KEY = "password-reset";
export const INVITATION_KEY = "invitation";
export const PASSWORD_RESET_SUBJECT = "Reset your Smithworks password";

const SAMPLE_TOKENS: Record<string, string> = {
  siteName: "Smithworks",
  name: "Ada",
  email: "ada@example.com",
  first_name: "Ada",
  last_name: "Lovelace",
  phone: "208-555-0100",
  company: "Smithworks",
  message: "Hello",
  link: "https://example.com/reset/sample",
  answers: "Email: ada@example.com",
  unsubscribe: "https://example.com/unsubscribe/sample",
};

const RESERVED_PERSONAL = new Set(["name", "link", "answers"]);

export function personalizeChoices(properties: Array<{ id: string; label: string }>) {
  return properties.filter((item) => /^[a-z][a-z0-9_]*$/.test(item.id) && !RESERVED_PERSONAL.has(item.id));
}

export function emailTypeById(id: string) {
  return EMAIL_TYPES.find((item) => item.id === id) || null;
}

export function isEmailModule(value: string): value is EmailModule {
  return (EMAIL_MODULES as readonly string[]).includes(value);
}

function emailDefaults(settings: Record<string, unknown>): Record<string, unknown> {
  return { maxWidth: "600", minWidth: "0", ...settings };
}

export function emailHeaderHtml() {
  return siteLogoImage("{siteLogo}");
}

export function emailFooterHtml() {
  return "<p>{siteName}<br>{siteAddress1}<br>{siteAddress2}<br>{siteCity}, {siteState} {sitePostal}<br>{siteCountry}<br>{sitePhone}<br><a href=\"mailto:{siteEmail}\">{siteEmail}</a></p><p><a href=\"{unsubscribe}\">Unsubscribe</a></p>";
}

export function emailModuleDefault(module: EmailModule): Record<string, unknown> {
  if (module === "email-header") return emailDefaults({ html: emailHeaderHtml(), text: "" });
  if (module === "email-footer") return emailDefaults({ html: emailFooterHtml(), text: "" });
  if (module === "headers") return emailDefaults({ text: "A note from {siteName}", level: "h2" });
  if (module === "rich-text") return emailDefaults({ html: "<p>Hello {first_name},</p><p>{siteName} keeps pages, forms, email, and dashboards in one place. This note is a sample of that email.</p>" });
  if (module === "media") return emailDefaults({ src: "", alt: "A team working from one screen", href: "", file: "" });
  return emailDefaults({ label: "Open the site", href: "https://cp.smithworks.marketing", align: "left" });
}

export function standardTemplateInstances(): EmailInstance[] {
  return [
    { id: "standard-header", module: "email-header", settings: emailModuleDefault("email-header") },
    { id: "standard-copy", module: "rich-text", settings: emailModuleDefault("rich-text") },
    { id: "standard-footer", module: "email-footer", settings: emailModuleDefault("email-footer") },
  ];
}

export function sampleEmailInstances(mediaFile = ""): EmailInstance[] {
  const media = emailModuleDefault("media");
  if (mediaFile) {
    media.file = mediaFile;
    media.src = `/files/${mediaFile}?inline=1`;
  }
  return [
    { id: "sample-header", module: "email-header", settings: emailModuleDefault("email-header") },
    { id: "sample-heading", module: "headers", settings: emailModuleDefault("headers") },
    { id: "sample-copy", module: "rich-text", settings: emailModuleDefault("rich-text") },
    { id: "sample-media", module: "media", settings: media },
    { id: "sample-button", module: "buttons", settings: emailModuleDefault("buttons") },
    { id: "sample-footer", module: "email-footer", settings: emailModuleDefault("email-footer") },
  ];
}

export function untouchedEmailTemplate(instances: EmailInstance[]) {
  return instances.length === 1 && instances[0]?.module === "rich-text" && instances[0].settings.html === "<p>Write the message here.</p>";
}

export function emailChromeForBody(body: EmailInstance[], header: EmailInstance[], footer: EmailInstance[]) {
  return {
    header: body.some((item) => item.module === "email-header") ? [] : header,
    footer: body.some((item) => item.module === "email-footer") ? [] : footer,
  };
}

export function headerChromeInstances(): EmailInstance[] {
  return [{ id: "chrome-header", module: "email-header", settings: emailModuleDefault("email-header") }];
}

export function footerChromeInstances(): EmailInstance[] {
  return [{ id: "chrome-footer", module: "email-footer", settings: emailModuleDefault("email-footer") }];
}

export function placeUnsubscribeLink(html: string, href: string) {
  const safe = href.replace(/"/g, "%22");
  if (html.includes("{unsubscribe}")) return html.replaceAll("{unsubscribe}", safe);
  const line = `<p style="margin:24px 0 0;font-size:12px;line-height:1.4;"><a href="${safe}">Unsubscribe</a></p>`;
  if (html.includes("</body>")) return html.replace("</body>", `${line}</body>`);
  return `${html}${line}`;
}

export function readEmailInstances(raw: string): EmailInstance[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Partial<EmailInstance>;
      if (typeof row.id !== "string" || !row.module || !isEmailModule(row.module)) return [];
      const settings = row.settings && typeof row.settings === "object" ? row.settings as Record<string, unknown> : {};
      return [{ id: row.id, module: row.module, settings: { ...emailModuleDefault(row.module), ...settings } }];
    });
  } catch {
    return [];
  }
}

export function copyEmailInstances(instances: EmailInstance[], nextId: () => string): EmailInstance[] {
  return instances.map((item) => ({ id: nextId(), module: item.module, settings: { ...item.settings } }));
}

export function resetEmailInstances(instances: EmailInstance[], defaults: Partial<Record<EmailModule, Record<string, unknown>>>): EmailInstance[] {
  return instances.map((item) => ({ ...item, settings: { ...(defaults[item.module] || emailModuleDefault(item.module)) } }));
}

export function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeHref(value: string) {
  const href = value.trim();
  if (!href || href.startsWith("{")) return href;
  if (/^(https?:|mailto:|tel:)/i.test(href)) return href;
  return "";
}

function quotedAttr(attrs: string, name: string) {
  const quoted = new RegExp(`${name}\\s*=\\s*"([^"]*)"|${name}\\s*=\\s*'([^']*)'`, "i").exec(attrs);
  return quoted?.[1] || quoted?.[2] || "";
}

function emailImage(attrs: string) {
  const src = quotedAttr(attrs, "src").replace(/&amp;/g, "&");
  const allowed = src === "{siteLogo}" || src.startsWith("https://") || src.startsWith("/files/");
  if (!allowed) return "";
  const alt = quotedAttr(attrs, "alt");
  const logo = /data-site-logo\s*=\s*"1"/i.test(attrs) ? " data-site-logo=\"1\"" : "";
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${logo} style="display:block;max-width:100%;height:auto;border:0;">`;
}

export function emailRichText(input: string) {
  const allowed = new Set(["p", "br", "strong", "em", "b", "i", "ul", "ol", "li", "h1", "h2", "h3", "a", "img"]);
  return input.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (match, name: string, attrs: string) => {
    const tag = name.toLowerCase();
    if (!allowed.has(tag)) return "";
    if (tag === "br") return "<br>";
    if (match.startsWith("</")) return `</${tag}>`;
    if (tag === "img") return emailImage(attrs);
    if (tag === "a") {
      const href = safeHref(quotedAttr(attrs, "href"));
      return href ? `<a href="${escapeHtml(href)}">` : "<a>";
    }
    return `<${tag}>`;
  });
}

function textSetting(settings: Record<string, unknown>, key: string) {
  return typeof settings[key] === "string" ? settings[key] : "";
}

function emailMediaSrc(settings: Record<string, unknown>) {
  const file = textSetting(settings, "file").trim();
  if (/^[A-Za-z0-9_-]{8,}$/.test(file)) return `/files/${file}?inline=1`;
  const src = textSetting(settings, "src").trim();
  if (/^https?:\/\//i.test(src) || src.startsWith("/files/")) return src;
  return "";
}

function widthNumber(value: string, fallback: number, low: number, high: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(high, Math.max(low, Math.round(parsed)));
}

function moduleWidth(settings: Record<string, unknown>) {
  const max = widthNumber(textSetting(settings, "maxWidth"), 600, 200, 800);
  const min = widthNumber(textSetting(settings, "minWidth"), 0, 0, max);
  return { max, min };
}

export const EMAIL_CLIENT_STYLE = "<style>@media only screen and (max-width:600px){.email-module,.email-shell{width:100%!important;min-width:0!important;max-width:100%!important;}}</style>";

function moduleTable(settings: Record<string, unknown>, inner: string, cellStyle: string) {
  if (!inner) return "";
  const width = moduleWidth(settings);
  return `<table role="presentation" class="email-module" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:${width.max}px;min-width:${width.min}px;"><tr><td style="${cellStyle}">${inner}</td></tr></table>`;
}

function moduleHtml(instance: EmailInstance) {
  const settings = instance.settings;
  if (instance.module === "email-header") {
    const html = textSetting(settings, "html").trim();
    if (html) return moduleTable(settings, emailRichText(html), "padding:0 0 16px;border-bottom:1px solid #e4e7ec;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;");
    const text = textSetting(settings, "text").trim();
    if (!text) return "";
    return moduleTable(settings, escapeHtml(text), "padding:0 0 16px;border-bottom:1px solid #e4e7ec;font-family:Arial,Helvetica,sans-serif;font-size:20px;line-height:1.3;font-weight:700;color:#1a1a1a;");
  }
  if (instance.module === "email-footer") {
    const html = textSetting(settings, "html").trim();
    if (html) return moduleTable(settings, emailRichText(html), "padding:16px 0 0;border-top:1px solid #e4e7ec;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#667085;");
    const text = textSetting(settings, "text").trim();
    if (!text) return "";
    return moduleTable(settings, escapeHtml(text), "padding:16px 0 0;border-top:1px solid #e4e7ec;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#667085;");
  }
  if (instance.module === "headers") {
    const text = textSetting(settings, "text").trim();
    if (!text) return "";
    const level = textSetting(settings, "level") === "h1" || textSetting(settings, "level") === "h3" ? textSetting(settings, "level") : "h2";
    const size = level === "h1" ? "28px" : level === "h3" ? "18px" : "22px";
    return moduleTable(settings, escapeHtml(text), `padding:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:${size};line-height:1.3;font-weight:700;color:#1a1a1a;`);
  }
  if (instance.module === "rich-text") {
    return moduleTable(settings, emailRichText(textSetting(settings, "html")), "padding:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;");
  }
  if (instance.module === "media") {
    const src = emailMediaSrc(settings);
    if (!src) return "";
    const alt = escapeHtml(textSetting(settings, "alt"));
    const image = `<img src="${escapeHtml(src)}" alt="${alt}" width="100%" style="display:block;width:100%;max-width:100%;height:auto;border:0;">`;
    const href = safeHref(textSetting(settings, "href"));
    const linked = href ? `<a href="${escapeHtml(href)}">${image}</a>` : image;
    return moduleTable(settings, linked, "padding:0 0 16px;font-family:Arial,Helvetica,sans-serif;");
  }
  const label = escapeHtml(textSetting(settings, "label") || "Continue");
  const href = escapeHtml(safeHref(textSetting(settings, "href")) || "#");
  const align = textSetting(settings, "align") === "center" ? "center" : "left";
  const button = `<table role="presentation" cellpadding="0" cellspacing="0" align="${align}"><tr><td style="background:#005287;border-radius:4px;"><a href="${href}" style="display:inline-block;padding:12px 18px;background:#005287;color:#ffffff;text-decoration:none;border-radius:4px;font-family:Arial,Helvetica,sans-serif;font-size:16px;">${label}</a></td></tr></table>`;
  return moduleTable(settings, button, `padding:0 0 16px;text-align:${align};`);
}

export function applyEmailTokens(html: string, tokens: Record<string, string>) {
  const withSite = applySiteTokens(html, {
    siteName: tokens.siteName,
    siteLogo: tokens.siteLogo,
    siteAddress1: tokens.siteAddress1,
    siteAddress2: tokens.siteAddress2,
    siteCity: tokens.siteCity,
    siteState: tokens.siteState,
    sitePostal: tokens.sitePostal,
    siteCountry: tokens.siteCountry,
    sitePhone: tokens.sitePhone,
    siteEmail: tokens.siteEmail,
  });
  return withSite.replace(/\{([a-z][a-z0-9_]*)\}/g, (match, key: string) => {
    if (!(key in tokens)) return match;
    return escapeHtml(tokens[key] || "").replace(/\n/g, "<br>");
  });
}

function previewHtml(text: string) {
  const value = text.trim();
  if (!value) return "";
  return `<div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(value)}</div>`;
}

export function emailCanvasWidth(maxWidth: string, minWidth: string) {
  const max = widthNumber(maxWidth.trim() || "600", 600, 200, 800);
  const min = widthNumber(minWidth.trim() || "0", 0, 0, max);
  return { max: String(max), min: String(min) };
}

export function renderEmailHtml(input: { header: EmailInstance[]; body: EmailInstance[]; footer: EmailInstance[]; tokens?: Record<string, string>; sample?: boolean; baseUrl?: string; previewText?: string; maxWidth?: string; minWidth?: string }) {
  const tokens = input.sample ? { ...SAMPLE_TOKENS, ...input.tokens } : input.tokens || {};
  const width = emailCanvasWidth(input.maxWidth || "", input.minWidth || "");
  const section = (instances: EmailInstance[]) => instances.map(moduleHtml).join("");
  const inner = `${previewHtml(input.previewText || "")}${section(input.header)}${section(input.body)}${section(input.footer)}`;
  const client = `<style>@media only screen and (max-width:${width.max}px){.email-module,.email-shell{width:100%!important;min-width:0!important;max-width:100%!important;}}</style>`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${client}</head><body style="margin:0;padding:0;background:#f4f5f6;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f6;"><tr><td align="center" style="padding:24px 12px;"><table role="presentation" class="email-shell" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:${width.max}px;min-width:${width.min}px;background:#ffffff;"><tr><td style="padding:32px 24px;font-family:Arial,Helvetica,sans-serif;">${inner}</td></tr></table></td></tr></table></body></html>`;
  return absoluteEmailUrls(applyEmailTokens(html, tokens), input.baseUrl || "");
}

export function renderEmailFragment(instances: EmailInstance[], tokens: Record<string, string>, sample = false) {
  const html = instances.map(moduleHtml).join("") || "<p style=\"margin:0;color:#667085;\">This part is empty.</p>";
  return applyEmailTokens(html, sample ? { ...SAMPLE_TOKENS, ...tokens } : tokens);
}
