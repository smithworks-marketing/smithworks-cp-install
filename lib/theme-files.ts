import fs from "node:fs";
import path from "node:path";
import { siteCustomRoot } from "@/lib/custom-site";
import { coreModules } from "@/lib/modules";
import { layoutId, layoutList, mergeModuleLayouts, type ModuleLayouts } from "@/lib/module-layouts";
import { themePackageKeys } from "@/lib/theme-fields";

const SAFE = /^[a-z0-9-]+$/;
const MODULES = ["hero", "media", "rich-text", "cards", "listing", "author", "headlines", "search", "five-star", "form", "header", "footer", "login", "unsubscribe"];

function safe(value: string) {
  return SAFE.test(value);
}

function readExisting(files: string[]) {
  for (const file of files) {
    if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  }
  return "";
}

export type TemplateCall = { kind: "partial" | "module"; name: string };

const CALLS = /\{\{(partial|module)\s+([a-z0-9-]+)\}\}/g;

export function parseTemplateCalls(source: string): TemplateCall[] {
  const calls: TemplateCall[] = [];
  const pattern = new RegExp(CALLS.source, "g");
  let match = pattern.exec(source);
  while (match) {
    calls.push({ kind: match[1] === "partial" ? "partial" : "module", name: match[2] });
    match = pattern.exec(source);
  }
  return calls;
}

const CONTENT_OPEN = /<([a-zA-Z][\w:-]*)\b([^>]*\bid\s*=\s*["']content["'][^>]*)>/i;

function tagClose(source: string, from: number, name: string) {
  const open = new RegExp(`<${name}\\b[^>]*>`, "gi");
  const close = new RegExp(`</${name}\\s*>`, "gi");
  open.lastIndex = from;
  close.lastIndex = from;
  let depth = 1;
  let nextOpen = open.exec(source);
  let nextClose = close.exec(source);
  while (nextClose) {
    if (nextOpen && nextOpen.index < nextClose.index) {
      depth += 1;
      nextOpen = open.exec(source);
      continue;
    }
    depth -= 1;
    if (depth === 0) return { start: nextClose.index, end: nextClose.index + nextClose[0].length };
    nextClose = close.exec(source);
  }
  return null;
}

function regionAt(source: string, open: RegExpExecArray | null) {
  if (!open || open.index == null) return null;
  const close = tagClose(source, open.index + open[0].length, open[1]);
  if (!close) return null;
  return {
    before: source.slice(0, open.index),
    tag: open[1],
    attributes: open[2],
    inner: source.slice(open.index + open[0].length, close.start),
    after: source.slice(close.end),
  };
}

export function contentRegion(source: string) {
  return regionAt(source, CONTENT_OPEN.exec(source));
}

export function tagRegion(source: string, name: string) {
  if (!/^[a-zA-Z][\w:-]*$/.test(name)) return null;
  return regionAt(source, new RegExp(`<(${name})\\b([^>]*)>`, "i").exec(source));
}

export function elementAttributes(source: string) {
  const attributes: Record<string, string> = {};
  const pattern = /([:@\w-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let match = pattern.exec(source);
  while (match) {
    const name = match[1] === "class" ? "className" : match[1];
    attributes[name] = match[3] ?? match[4] ?? "";
    match = pattern.exec(source);
  }
  return attributes;
}

export function readPageTemplate(themeKey: string, templateKey = "page") {
  if (!safe(themeKey) || !safe(templateKey)) return "";
  return readExisting([
    path.join(process.cwd(), "themes", themeKey, "templates", `${templateKey}--page.html`),
    path.join(process.cwd(), "core", "templates", `${templateKey}--page.html`),
  ]);
}

export function themePageTemplates(themeKey: string) {
  if (!safe(themeKey)) return [];
  const directory = path.join(process.cwd(), "themes", themeKey, "templates");
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).flatMap((file) => {
    if (!file.endsWith("--page.html")) return [];
    const id = file.slice(0, -"--page.html".length);
    if (!safe(id)) return [];
    const name = id.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
    return [{ id, name }];
  });
}

export function readThemePartial(themeKey: string, name: string) {
  if (!safe(themeKey) || !safe(name)) return "";
  const file = path.join(process.cwd(), "themes", themeKey, "partials", `${name}--partial.html`);
  if (!fs.existsSync(file)) return "";
  return fs.readFileSync(file, "utf8");
}

export function readPartial(themeKey: string, name: string) {
  if (!safe(themeKey) || !safe(name)) return "";
  return readExisting([
    path.join(process.cwd(), "themes", themeKey, "partials", `${name}--partial.html`),
    path.join(process.cwd(), "core", "partials", `${name}--partial.html`),
  ]);
}

function moduleJson(file: string): ModuleLayouts | null {
  if (!fs.existsSync(file)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { defaultLayout?: unknown; layouts?: unknown };
    return { defaultLayout: layoutId(parsed.defaultLayout), layouts: layoutList(parsed.layouts) };
  } catch {
    return null;
  }
}

export function readModuleDefinition(themeKey: string, moduleId: string): ModuleLayouts {
  const empty = { defaultLayout: "", layouts: [] };
  if (!safe(themeKey) || !safe(moduleId)) return empty;
  const customRoot = siteCustomRoot();
  const core = moduleJson(path.join(process.cwd(), "core", "modules", moduleId, "module.json")) || empty;
  const theme = moduleJson(path.join(process.cwd(), "themes", themeKey, "modules", moduleId, "module.json"));
  const custom = customRoot ? moduleJson(path.join(customRoot, "modules", moduleId, "module.json")) : null;
  return mergeModuleLayouts(mergeModuleLayouts(core, theme), custom || empty);
}

export function readModuleFile(themeKey: string, moduleId: string, kind: "html" | "css" | "js") {
  if (!safe(themeKey) || !safe(moduleId)) return "";
  const customRoot = siteCustomRoot();
  return readExisting([
    ...(customRoot ? [path.join(customRoot, "modules", moduleId, `module.${kind}`)] : []),
    path.join(process.cwd(), "themes", themeKey, "modules", moduleId, `module.${kind}`),
    path.join(process.cwd(), "core", "modules", moduleId, `module.${kind}`),
  ]);
}

const CUSTOM_CSS_NAME = "custom-styles.css";
export const MAX_CUSTOM_CSS_BYTES = 200 * 1024;

export function themeCustomCssTarget(themeKey: string) {
  if (!/^[a-z0-9-]+$/.test(themeKey) || !themePackageKeys().includes(themeKey)) return "";
  const customRoot = siteCustomRoot();
  if (customRoot) {
    const file = path.join(customRoot, "themes", themeKey, "css", CUSTOM_CSS_NAME);
    const relative = path.relative(customRoot, file);
    if (relative !== path.join("themes", themeKey, "css", CUSTOM_CSS_NAME)) return "";
    if (relative.startsWith("..") || path.isAbsolute(relative)) return "";
    return file;
  }
  const themesDir = path.join(process.cwd(), "themes");
  let root = "";
  try {
    if (!fs.lstatSync(themesDir).isDirectory()) return "";
    root = fs.realpathSync(themesDir);
  } catch {
    return "";
  }
  const themeDir = path.join(root, themeKey);
  try {
    if (!fs.lstatSync(themeDir).isDirectory()) return "";
  } catch {
    return "";
  }
  const file = path.join(themeDir, "css", CUSTOM_CSS_NAME);
  const relative = path.relative(root, file);
  if (relative !== path.join(themeKey, "css", CUSTOM_CSS_NAME)) return "";
  if (relative.startsWith("..") || path.isAbsolute(relative)) return "";
  return file;
}

export function readThemeCustomCss(themeKey: string) {
  const file = themeCustomCssTarget(themeKey);
  if (!file || !fs.existsSync(file)) return "";
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > MAX_CUSTOM_CSS_BYTES) return "";
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

export function writeThemeCustomCss(themeKey: string, source: string) {
  if (typeof source !== "string" || source.includes("\0")) throw new Error("That stylesheet could not be saved.");
  if (Buffer.byteLength(source, "utf8") > MAX_CUSTOM_CSS_BYTES) throw new Error("Custom CSS is limited to 200 KB.");
  const file = themeCustomCssTarget(themeKey);
  if (!file) throw new Error("That theme is not available.");
  const cssDir = path.dirname(file);
  const temp = path.join(cssDir, `.${CUSTOM_CSS_NAME}.${process.pid}.tmp`);
  try {
    if (fs.existsSync(cssDir)) {
      if (!fs.lstatSync(cssDir).isDirectory()) throw new Error("That theme is not available.");
    } else {
      fs.mkdirSync(cssDir);
    }
    if (fs.existsSync(file) && !fs.lstatSync(file).isFile()) throw new Error("That theme is not available.");
    const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW || 0);
    const fd = fs.openSync(temp, flags, 0o644);
    try {
      fs.writeFileSync(fd, source);
    } finally {
      fs.closeSync(fd);
    }
    try {
      fs.renameSync(temp, file);
    } catch (error) {
      fs.rmSync(temp, { force: true });
      throw error;
    }
  } catch (error) {
    if (error instanceof Error && ["That theme is not available.", "That stylesheet could not be saved.", "Custom CSS is limited to 200 KB."].includes(error.message)) throw error;
    throw new Error("That stylesheet could not be saved.");
  }
}

export function readThemeStylesheet(themeKey: string, name: "theme.css" | "custom-styles.css") {
  if (!safe(themeKey)) return "";
  const customRoot = name === "custom-styles.css" ? siteCustomRoot() : "";
  return readExisting([
    ...(customRoot ? [path.join(customRoot, "themes", themeKey, "css", name)] : []),
    path.join(process.cwd(), "themes", themeKey, "css", name),
    path.join(process.cwd(), "core", "css", name),
  ]);
}

export function themeStylesheet(themeKey: string) {
  const ids = [...new Set([...MODULES, ...coreModules().map((module) => module.id)])];
  const modules = ids.map((id) => readModuleFile(themeKey, id, "css")).filter((css) => css.trim());
  const picture = readExisting([path.join(process.cwd(), "core", "css", "picture.css")]);
  const theme = readThemeStylesheet(themeKey, "theme.css");
  const custom = readThemeStylesheet(themeKey, "custom-styles.css");
  return [...modules, picture, theme, custom].filter((css) => css.trim()).join("\n");
}

export function expandCalls(source: string, renderCall: (call: TemplateCall) => string) {
  return source.replace(/\{\{(partial|module)\s+([a-z0-9-]+)\}\}/g, (_match, kind: string, name: string) => {
    return renderCall({ kind: kind === "partial" ? "partial" : "module", name });
  });
}
