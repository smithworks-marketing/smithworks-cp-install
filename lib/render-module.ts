import fs from "node:fs";
import path from "node:path";
import { cleanHtml } from "./html";

export function renderModuleHtml(themeKey: string, html: string) {
  const safe = cleanHtml(html);
  const override = path.join(process.cwd(), "themes", themeKey, "overrides", "rich-text.html");
  if (fs.existsSync(override)) return fs.readFileSync(override, "utf8").replace("{{content}}", safe);
  return `<div class="sw-rich-text">${safe}</div>`;
}

export function renderExampleNote(themeKey: string, text: string) {
  const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const override = path.join(process.cwd(), "themes", themeKey, "overrides", "example-note.html");
  if (fs.existsSync(override)) return fs.readFileSync(override, "utf8").replace("{{content}}", safe);
  return `<div class="sw-example-note">${safe}</div>`;
}
