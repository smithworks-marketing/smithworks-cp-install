import fs from "node:fs";
import path from "node:path";
import { assembleDocumentation, loadDocFragments, parseDocumentationText } from "@/lib/doc-fragments";

const ID = /^[a-z0-9-]{1,64}$/;

function documentationFile(id: string, file: string) {
  return file.startsWith(`core/extensions/${id}/docs/`) && file.endsWith(".json");
}

export function extensionFileOwned(id: string, file: string) {
  if (!ID.test(id) || !file || file.startsWith("/") || file.startsWith("packages/") || file.startsWith("install/") || file.split("/").includes("..")) return false;
  if (file.startsWith(`core/extensions/${id}/`)) return true;
  const migration = file.startsWith("migrations/") ? file.slice("migrations/".length) : "";
  return Boolean(migration) && !migration.includes("/") && migration.includes(id);
}

export function extensionReleaseOwned(item: { id: string; kind: string; files: string[] }) {
  if (item.kind !== "extension" || !ID.test(item.id) || !item.files.length) return false;
  if (!item.files.some((file) => documentationFile(item.id, file))) return false;
  return item.files.every((file) => extensionFileOwned(item.id, file));
}

export function acceptExtensionRelease(item: { id: string; kind: string; files: string[] }, contents: Record<string, string>) {
  if (!extensionReleaseOwned(item)) return null;
  const files: Record<string, string> = {};
  for (const file of item.files.filter((entry) => documentationFile(item.id, entry))) {
    const text = contents[file];
    if (typeof text !== "string") return null;
    files[file] = text;
  }
  const parsed = [];
  for (const [file, text] of Object.entries(files)) {
    const fragment = parseDocumentationText(path.basename(file), text, `extension:${item.id}`, 3);
    if (!fragment) return null;
    parsed.push(fragment);
  }
  const sections = parsed.filter((fragment) => !fragment.attachesTo && fragment.title && fragment.routing?.some((row) => row[1] === fragment.title));
  if (!sections.length) return null;
  return { titles: sections.map((fragment) => fragment.title || ""), sectionIds: sections.map((fragment) => fragment.id) };
}

export function extensionSectionsReady(root: string, id: string, sectionIds: string[]) {
  if (!sectionIds.length) return false;
  const manual = assembleDocumentation(loadDocFragments(root), new Set([id]));
  return sectionIds.every((sectionId) => manual.sections.some((section) => section.id === sectionId));
}

export function localDocumentationTitles(id: string, files: string[], root = process.cwd()) {
  const docs = files.filter((file) => documentationFile(id, file));
  if (!docs.length) return null;
  const contents: Record<string, string> = {};
  const base = path.resolve(root);
  for (const file of docs) {
    const full = path.resolve(root, file);
    if (!full.startsWith(base + path.sep) || !fs.existsSync(full)) return null;
    contents[file] = fs.readFileSync(full, "utf8");
  }
  return acceptExtensionRelease({ id, kind: "extension", files }, contents)?.titles || null;
}
