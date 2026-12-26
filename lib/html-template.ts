export type TemplateValue = string | number | boolean | null | undefined | TemplateValue[] | { [key: string]: TemplateValue };

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function isEmpty(value: TemplateValue) {
  if (value == null || value === false || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function lookup(data: Record<string, TemplateValue>, key: string): TemplateValue {
  if (Object.prototype.hasOwnProperty.call(data, key)) return data[key];
  return undefined;
}

function findEnd(source: string, from: number, name: string) {
  let depth = 1;
  let index = from;
  while (index < source.length) {
    const open = source.indexOf("{{", index);
    if (open === -1) return null;
    if (source.startsWith("{{{", open)) {
      const rawEnd = source.indexOf("}}}", open);
      if (rawEnd === -1) return null;
      index = rawEnd + 3;
      continue;
    }
    const close = source.indexOf("}}", open);
    if (close === -1) return null;
    const tag = source.slice(open + 2, close).trim();
    const token = tag.startsWith("#") || tag.startsWith("^") || tag.startsWith("/") ? tag.slice(1).trim() : "";
    if ((tag.startsWith("#") || tag.startsWith("^")) && token === name) depth += 1;
    if (tag.startsWith("/") && token === name) {
      depth -= 1;
      if (depth === 0) return { start: open, end: close + 2 };
    }
    index = close + 2;
  }
  return null;
}

export function renderTemplate(source: string, data: Record<string, TemplateValue>) {
  let output = "";
  let index = 0;
  while (index < source.length) {
    const open = source.indexOf("{{", index);
    if (open === -1) {
      output += source.slice(index);
      break;
    }
    output += source.slice(index, open);
    if (source.startsWith("{{{", open)) {
      const rawEnd = source.indexOf("}}}", open);
      if (rawEnd === -1) {
        output += source.slice(open);
        break;
      }
      const value = lookup(data, source.slice(open + 3, rawEnd).trim());
      output += value == null || typeof value === "object" ? "" : String(value);
      index = rawEnd + 3;
      continue;
    }
    const close = source.indexOf("}}", open);
    if (close === -1) {
      output += source.slice(open);
      break;
    }
    const tag = source.slice(open + 2, close).trim();
    if (tag.startsWith("#") || tag.startsWith("^")) {
      const name = tag.slice(1).trim();
      const end = findEnd(source, close + 2, name);
      if (!end) {
        output += source.slice(open, close + 2);
        index = close + 2;
        continue;
      }
      const inner = source.slice(close + 2, end.start);
      const value = lookup(data, name);
      if (tag.startsWith("^")) {
        if (isEmpty(value)) output += renderTemplate(inner, data);
      } else if (Array.isArray(value)) {
        for (const item of value) {
          const scope = item && typeof item === "object" && !Array.isArray(item)
            ? { ...data, ...(item as Record<string, TemplateValue>) }
            : data;
          output += renderTemplate(inner, scope);
        }
      } else if (!isEmpty(value)) {
        output += renderTemplate(inner, data);
      }
      index = end.end;
      continue;
    }
    const value = lookup(data, tag);
    output += value == null || typeof value === "object" ? "" : escapeHtml(String(value));
    index = close + 2;
  }
  return output;
}

export function cssDeclarations(style: Record<string, string> | undefined) {
  if (!style) return "";
  return Object.entries(style).map(([key, value]) => {
    const name = key.startsWith("--") ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    return `${name}:${value}`;
  }).join(";");
}
