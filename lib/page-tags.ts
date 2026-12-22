export const TAG_LIMIT = 32;
export const TAG_LENGTH = 40;

export function tagKey(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase().slice(0, TAG_LENGTH);
}

export function cleanTag(name: string) {
  const text = name.trim().replace(/\s+/g, " ").slice(0, TAG_LENGTH);
  return tagKey(text) ? text : "";
}

export function readTags(value: unknown): string[] {
  let source: unknown[] = [];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      source = Array.isArray(parsed) ? parsed : [];
    } catch {
      source = [];
    }
  } else if (Array.isArray(value)) source = value;
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const item of source) {
    const name = cleanTag(String(item || ""));
    const key = tagKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    tags.push(name);
    if (tags.length >= TAG_LIMIT) break;
  }
  return tags;
}

export function tagsFromForm(form: FormData) {
  return readTags(String(form.get("pageTags") || "").split(","));
}
