function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSearchModule(value: unknown) {
  return isRecord(value) && value.module === "search" && typeof value.machineName === "string";
}

function isSearchButton(value: unknown) {
  return isRecord(value) && value.linkType === "search";
}

export function stripSearchPlacement(value: unknown): { value: unknown; changed: boolean } {
  if (Array.isArray(value)) {
    let changed = false;
    const next: unknown[] = [];
    for (const item of value) {
      if (isSearchModule(item) || isSearchButton(item)) {
        changed = true;
        continue;
      }
      const child = stripSearchPlacement(item);
      if (child.changed) changed = true;
      next.push(child.value);
    }
    return { value: next, changed };
  }
  if (isRecord(value)) {
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const child = stripSearchPlacement(item);
      if (child.changed) changed = true;
      next[key] = child.value;
    }
    return { value: next, changed };
  }
  return { value, changed: false };
}

export function stripSearchJson(raw: string | null): { json: string; changed: boolean } {
  if (!raw) return { json: raw || "", changed: false };
  if (!/"module"\s*:\s*"search"/.test(raw) && !/"linkType"\s*:\s*"search"/.test(raw)) return { json: raw, changed: false };
  try {
    const result = stripSearchPlacement(JSON.parse(raw));
    if (!result.changed) return { json: raw, changed: false };
    return { json: JSON.stringify(result.value), changed: true };
  } catch {
    return { json: raw, changed: false };
  }
}
