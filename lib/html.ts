import sanitizeHtml from "sanitize-html";
import { mediaEmbedSrc } from "@/lib/media-embed";

export function fontColor(value: string) {
  const trimmed = value.trim();
  const hex = trimmed.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hex) return `#${hex[1].toLowerCase()}`;
  const rgb = trimmed.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
  if (!rgb) return "";
  const parts = rgb.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return "";
  return `#${parts.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

export function formMessageHtml(value: string) {
  const text = value.trim();
  if (!text) return "<p>Your message was saved.</p>";
  if (!/<[a-z]/i.test(text)) return `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
  const clean = cleanHtml(text).trim();
  const visible = clean.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  return visible ? clean : "<p>Your message was saved.</p>";
}

function restrictFrames(value: string) {
  return value.replace(/<iframe\b([^>]*?)>/gi, (tag, attrs: string) => {
    const match = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!match) return "";
    const src = mediaEmbedSrc(match[1]);
    if (!src) return "";
    return `<iframe${attrs.replace(match[0], `src="${src}"`)}>`;
  });
}

export function cleanHtml(value: string) {
  return sanitizeHtml(restrictFrames(value), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "h1", "h2", "iframe", "sup", "sub"],
    allowedAttributes: {
      a: ["href", "name", "target", "rel"],
      img: ["src", "alt", "srcset", "sizes", "class", "data-site-logo"],
      iframe: ["src", "title", "width", "height"],
      div: ["class"],
      table: ["class"],
      thead: ["class"],
      th: ["scope"],
      "*": ["style"],
    },
    allowedClasses: {
      div: ["table-responsive"],
      table: ["table", "table-striped"],
      thead: ["table-light"],
    },
    allowedStyles: {
      "*": {
        color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/],
        "background-color": [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/],
        "font-size": [/^(?:[8-9]|[1-6]\d|7[0-2])px$/],
        width: [/^\d+px$/],
        height: [/^\d+px$/],
        margin: [/^\d+px$/],
        "margin-top": [/^\d+px$/],
        "margin-right": [/^\d+px$/],
        "margin-bottom": [/^\d+px$/],
        "margin-left": [/^\d+px$/],
        "--sw-img-md": [/^(?:[1-9]|[1-4]\d|50)%$/],
        "--sw-img-xl": [/^(?:[1-9]|[1-4]\d|50)%$/],
        "--sw-img-width": [/^\d+px$/],
        "--sw-img-height": [/^\d+px$/],
      },
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { iframe: ["https"] },
    transformTags: {
      font: (_tagName, attribs) => {
        const color = fontColor(attribs.color || "");
        const next: { tagName: string; attribs: Record<string, string> } = { tagName: "span", attribs: {} };
        if (color) next.attribs.style = `color: ${color}`;
        return next;
      },
      a: (tagName, attribs) => ({
        tagName,
        attribs: attribs.target === "_blank" ? { ...attribs, rel: "noopener noreferrer" } : attribs,
      }),
    },
  });
}
