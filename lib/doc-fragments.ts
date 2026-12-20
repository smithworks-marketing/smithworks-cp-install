import fs from "node:fs";
import path from "node:path";
import { siteCustomRoot } from "@/lib/custom-site";

export type DocTable = { headers: [string, string]; rows: Array<[string, string]> };
export type DocPart = { kind: "p"; text: string } | { kind: "ul"; items: string[] } | { kind: "table"; table: DocTable };
export type DocSection = { id: string; title: string; parts: DocPart[] };

export type DocFragment = {
  owner: string;
  id: string;
  title?: string;
  place?: string;
  order: number;
  attachesTo?: string;
  routing?: Array<[string, string]>;
  parts: DocPart[];
};

export type LoadedFragment = DocFragment & { rank: number };

const PLACES = new Set(["people", "content", "appearance", "extensions", "settings", "site"]);
const ID = /^[a-z0-9-]{1,64}$/;

export function assembleDocumentation(fragments: LoadedFragment[], enabled: ReadonlySet<string> | null, removedModules: ReadonlySet<string> = new Set()) {
  const included = fragments.filter((fragment) => includeFragment(fragment, enabled, removedModules));
  const byId = new Map<string, LoadedFragment>();
  for (const fragment of included) {
    const current = byId.get(fragment.id);
    if (!current || fragment.rank > current.rank) byId.set(fragment.id, fragment);
  }
  const chosen = [...byId.values()];
  const sections = new Map<string, DocSection & { order: number; owner: string }>();
  for (const fragment of chosen) {
    if (fragment.attachesTo) continue;
    sections.set(fragment.id, {
      id: fragment.id,
      title: fragment.title || fragment.id,
      parts: fragment.parts.map((part) => structuredClone(part)),
      order: fragment.order,
      owner: fragment.owner,
    });
  }
  const attachments = chosen.filter((fragment) => fragment.attachesTo).sort(byOrder);
  for (const fragment of attachments) {
    const target = fragment.attachesTo ? sections.get(fragment.attachesTo) : undefined;
    if (target) {
      target.parts.push(...fragment.parts.map((part) => structuredClone(part)));
      continue;
    }
    if (!sections.has(fragment.id)) {
      sections.set(fragment.id, {
        id: fragment.id,
        title: fragment.title || fragment.id,
        parts: fragment.parts.map((part) => structuredClone(part)),
        order: fragment.order,
        owner: fragment.owner,
      });
    }
  }
  const ordered = [...sections.values()].sort(byOrder);
  const routing = routingRows(chosen);
  return {
    sections: ordered.map(({ id, title, parts }) => ({ id, title, parts })),
    routing: { headers: ["If the question is about…", "Read"] as [string, string], rows: routing },
  };
}

export function sectionsForItem(fragments: LoadedFragment[], enabled: ReadonlySet<string> | null, removedModules: ReadonlySet<string>, owner: string, sectionId = "") {
  const included = fragments.filter((fragment) => includeFragment(fragment, enabled, removedModules));
  const byId = new Map<string, LoadedFragment>();
  for (const fragment of included) {
    const current = byId.get(fragment.id);
    if (!current || fragment.rank > current.rank) byId.set(fragment.id, fragment);
  }
  const chosen = [...byId.values()];
  const sections = new Map<string, DocSection & { order: number; owner: string }>();
  for (const fragment of chosen) {
    if (fragment.attachesTo) continue;
    if (fragment.owner !== owner && fragment.id !== sectionId) continue;
    sections.set(fragment.id, {
      id: fragment.id,
      title: fragment.title || fragment.id,
      parts: fragment.parts.map((part) => structuredClone(part)),
      order: fragment.order,
      owner: fragment.owner,
    });
  }
  for (const fragment of chosen.filter((item) => item.attachesTo).sort(byOrder)) {
    const target = fragment.attachesTo ? sections.get(fragment.attachesTo) : undefined;
    if (!target) continue;
    target.parts.push(...fragment.parts.map((part) => structuredClone(part)));
  }
  return [...sections.values()].sort(byOrder).map(({ id, title, parts }) => ({ id, title, parts }));
}

export function loadDocFragments(root = process.cwd(), options: { themeKey?: string | null } = {}): LoadedFragment[] {
  const fragments: LoadedFragment[] = [];
  const bases = root === process.cwd() ? bundledDocBases() : explicitDocBases(root);
  const themeKey = safeKey(options.themeKey);
  readOwnedDir(bases.coreDocs, "core", 1, fragments);
  readModuleDocs(bases.modules, 2, fragments);
  readExtensionDocs(bases.extensions, 3, fragments);
  if (themeKey) {
    readOwnedDir(path.join(bases.themes, themeKey, "docs"), `theme:${themeKey}`, 4, fragments);
    readModuleDocs(path.join(bases.themes, themeKey, "modules"), 5, fragments);
  }
  readExtensionDocs(bases.packages, 6, fragments);
  readOwnedDir(bases.siteDocs, "site", 7, fragments);
  readModuleDocs(path.join(root, "custom", "modules"), 8, fragments);
  readExtensionDocs(path.join(root, "custom", "extensions"), 9, fragments);
  const custom = siteCustomRoot();
  if (custom) {
    readModuleDocs(path.join(custom, "modules"), 10, fragments);
    readExtensionDocs(path.join(custom, "extensions"), 11, fragments);
  }
  return fragments;
}

function bundledDocBases() {
  return {
    coreDocs: existingDir([
      path.join(process.cwd(), "core", "docs"),
      path.join(process.cwd(), "core", "core", "docs"),
      path.join(process.cwd(), "..", "core", "docs"),
    ]),
    extensions: existingDir([
      path.join(process.cwd(), "core", "extensions"),
      path.join(process.cwd(), "core", "core", "extensions"),
      path.join(process.cwd(), "..", "core", "extensions"),
    ]),
    modules: existingDir([
      path.join(process.cwd(), "core", "modules"),
      path.join(process.cwd(), "core", "core", "modules"),
      path.join(process.cwd(), "..", "core", "modules"),
    ]),
    themes: existingDir([
      path.join(process.cwd(), "themes"),
      path.join(process.cwd(), "themes", "themes"),
      path.join(process.cwd(), "..", "themes"),
    ]),
    packages: existingDir([
      path.join(process.cwd(), "packages"),
      path.join(process.cwd(), "packages", "packages"),
      path.join(process.cwd(), "..", "packages"),
    ]),
    siteDocs: existingDir([
      path.join(process.cwd(), "install", "docs"),
      path.join(process.cwd(), "install", "install", "docs"),
      path.join(process.cwd(), "..", "install", "docs"),
    ]),
  };
}

function explicitDocBases(root: string) {
  return {
    coreDocs: existingDir([path.join(root, "core", "docs"), path.join(root, "core", "core", "docs")]),
    extensions: existingDir([path.join(root, "core", "extensions"), path.join(root, "core", "core", "extensions")]),
    modules: existingDir([path.join(root, "core", "modules"), path.join(root, "core", "core", "modules")]),
    themes: existingDir([path.join(root, "themes"), path.join(root, "themes", "themes")]),
    packages: existingDir([path.join(root, "packages"), path.join(root, "packages", "packages")]),
    siteDocs: existingDir([path.join(root, "install", "docs"), path.join(root, "install", "install", "docs")]),
  };
}

function existingDir(candidates: string[]) {
  const found = candidates.find((dir) => fs.existsSync(dir));
  return found || candidates[0];
}

function safeKey(value: string | null | undefined) {
  return value && /^[a-z0-9-]{1,64}$/.test(value) ? value : "";
}

function includeFragment(fragment: LoadedFragment, enabled: ReadonlySet<string> | null, removedModules: ReadonlySet<string>) {
  if (fragment.owner.startsWith("module:") && removedModules.has(fragment.owner.slice("module:".length))) return false;
  if (fragment.owner === "core" || fragment.owner === "site" || fragment.owner.startsWith("module:") || fragment.owner.startsWith("theme:")) return true;
  if (!fragment.owner.startsWith("extension:")) return false;
  if (enabled === null) return true;
  return enabled.has(fragment.owner.slice("extension:".length));
}

function routingRows(fragments: LoadedFragment[]) {
  const best = new Map<string, { row: [string, string]; rank: number; order: number }>();
  for (const fragment of fragments) {
    for (const row of fragment.routing || []) {
      const current = best.get(row[0]);
      if (!current || fragment.rank > current.rank || (fragment.rank === current.rank && fragment.order < current.order)) {
        best.set(row[0], { row, rank: fragment.rank, order: fragment.order });
      }
    }
  }
  return [...best.values()].sort((a, b) => a.order - b.order || a.row[0].localeCompare(b.row[0])).map((item) => item.row);
}

function byOrder(a: { order: number; owner: string; id: string }, b: { order: number; owner: string; id: string }) {
  return a.order - b.order || a.owner.localeCompare(b.owner) || a.id.localeCompare(b.id);
}

function readModuleDocs(dir: string, rank: number, fragments: LoadedFragment[]) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || !ID.test(entry.name)) continue;
    const manifestPath = path.join(dir, entry.name, "module.json");
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as { id?: string };
        if (manifest.id !== entry.name) continue;
      } catch {
        continue;
      }
    } else if (!fs.existsSync(path.join(dir, entry.name, "docs"))) continue;
    readOwnedDir(path.join(dir, entry.name, "docs"), `module:${entry.name}`, rank, fragments);
  }
}

function readExtensionDocs(dir: string, rank: number, fragments: LoadedFragment[]) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(dir, entry.name, "extension.json");
    if (!fs.existsSync(manifestPath)) continue;
    let id = "";
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as { id?: string };
      id = typeof manifest.id === "string" ? manifest.id : "";
    } catch {
      id = "";
    }
    if (!ID.test(id) || id !== entry.name) continue;
    readOwnedDir(path.join(dir, entry.name, "docs"), `extension:${id}`, rank, fragments);
  }
}

function readOwnedDir(dir: string, owner: string, rank: number, fragments: LoadedFragment[]) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir).filter((item) => item.endsWith(".json")).sort()) {
    const fragment = readFragment(path.join(dir, name), owner, rank);
    if (fragment) fragments.push(fragment);
  }
}

function readFragment(file: string, owner: string, rank: number): LoadedFragment | null {
  let text = "";
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
  return parseDocumentationText(path.basename(file), text, owner, rank);
}

export function parseDocumentationText(fileName: string, text: string, owner: string, rank: number): LoadedFragment | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const row = parsed as Record<string, unknown>;
  if (row.owner !== owner || typeof row.id !== "string" || !ID.test(row.id) || path.basename(fileName) !== `${row.id}.json` || typeof row.order !== "number") return null;
  const parts = readParts(row.parts);
  if (!parts) return null;
  const attachesTo = typeof row.attachesTo === "string" && ID.test(row.attachesTo) ? row.attachesTo : undefined;
  const title = typeof row.title === "string" && row.title.trim() ? row.title.trim() : undefined;
  if (!attachesTo && !title) return null;
  const place = typeof row.place === "string" && PLACES.has(row.place) ? row.place : undefined;
  return {
    owner,
    id: row.id,
    title,
    place,
    order: row.order,
    attachesTo,
    routing: readRouting(row.routing),
    parts,
    rank,
  };
}

function readParts(value: unknown): DocPart[] | null {
  if (!Array.isArray(value)) return null;
  const parts: DocPart[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const part = item as Record<string, unknown>;
    if (part.kind === "p" && typeof part.text === "string") parts.push({ kind: "p", text: part.text });
    else if (part.kind === "ul" && Array.isArray(part.items) && part.items.every((entry) => typeof entry === "string")) parts.push({ kind: "ul", items: part.items });
    else if (part.kind === "table" && part.table && typeof part.table === "object") {
      const table = part.table as Record<string, unknown>;
      const headers = table.headers;
      const rows = table.rows;
      if (!Array.isArray(headers) || headers.length !== 2 || headers.some((entry) => typeof entry !== "string")) return null;
      if (!Array.isArray(rows) || rows.some((row) => !Array.isArray(row) || row.length !== 2 || row.some((entry) => typeof entry !== "string"))) return null;
      parts.push({ kind: "table", table: { headers: [headers[0], headers[1]], rows: rows.map((row) => [row[0], row[1]]) } });
    } else return null;
  }
  return parts;
}

function readRouting(value: unknown) {
  if (!Array.isArray(value)) return [];
  const rows: Array<[string, string]> = [];
  for (const item of value) {
    if (!Array.isArray(item) || item.length !== 2 || typeof item[0] !== "string" || typeof item[1] !== "string") continue;
    rows.push([item[0], item[1]]);
  }
  return rows;
}
