export const GENERIC_FONTS = ["sans-serif", "serif", "monospace"] as const;

export const SYSTEM_FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Helvetica", value: "Helvetica, Arial, sans-serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Tahoma", value: "Tahoma, sans-serif" },
  { label: "Trebuchet MS", value: '"Trebuchet MS", sans-serif' },
  { label: "Times New Roman", value: '"Times New Roman", Times, serif' },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Palatino", value: 'Palatino, "Palatino Linotype", serif' },
  { label: "Courier New", value: '"Courier New", Courier, monospace' },
] as const;

export type FontFace = { family: string; href: string; source: "theme" | "site"; fileId?: string; weight?: string };

export function fontFamilyFromName(filename: string) {
  return filename.replace(/\.[^.]+$/, "").replace(/["']/g, "").trim();
}

export function fontSlug(family: string) {
  return family.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function fontLoadKey(family: string) {
  return `font_load__${fontSlug(family)}`;
}

export function cssFamily(family: string) {
  return /[^A-Za-z0-9-]/.test(family) ? `"${family.replace(/"/g, "")}"` : family;
}

export function fontStack(family: string) {
  if ((GENERIC_FONTS as readonly string[]).includes(family)) return family;
  return `${cssFamily(family)}, sans-serif`;
}

export function fontFamilyOf(stack: string) {
  return (stack.split(",")[0] || "").trim().replace(/^["']|["']$/g, "");
}

export function fontFallback(stack: string) {
  const rest = stack.split(",").slice(1).map((part) => part.trim()).filter(Boolean);
  return rest.join(", ") || "sans-serif";
}

export function fontIsOff(stored: Record<string, string>, family: string, source: FontFace["source"]) {
  return source === "theme" && stored[fontLoadKey(family)] === "false";
}

export function activeFace(family: string, faces: FontFace[], stored: Record<string, string>) {
  const matches = faces.filter((face) => face.family.toLowerCase() === family.toLowerCase() && !fontIsOff(stored, face.family, face.source));
  return matches.find((face) => face.source === "theme") || matches[0] || null;
}

export function appliedFont(stack: string, faces: FontFace[], stored: Record<string, string>) {
  const family = fontFamilyOf(stack);
  if (!family || (GENERIC_FONTS as readonly string[]).includes(family)) return stack;
  const known = faces.some((face) => face.family.toLowerCase() === family.toLowerCase());
  if (!known) return stack;
  return activeFace(family, faces, stored) ? stack : fontFallback(stack);
}

export function applyFontChoices(style: Record<string, string>, faces: FontFace[], stored: Record<string, string>) {
  const next = { ...style };
  for (const [key, value] of Object.entries(next)) {
    if (!/[a-z]/i.test(value) || /^\d/.test(value)) continue;
    next[key] = appliedFont(value, faces, stored);
  }
  return next;
}

export function requestedFaces(faces: FontFace[], stored: Record<string, string>, values: string[]) {
  const used = new Set(values.map((value) => fontFamilyOf(value).toLowerCase()).filter(Boolean));
  const chosen = new Map<string, FontFace>();
  for (const face of faces) {
    const key = face.family.toLowerCase();
    if (!used.has(key) || fontIsOff(stored, face.family, face.source)) continue;
    const slot = `${key}\n${fontFaceWeight(face.weight)}`;
    const current = chosen.get(slot);
    if (!current || (current.source === "site" && face.source === "theme")) chosen.set(slot, face);
  }
  return [...chosen.values()];
}

export function fontFaceWeight(weight: string | undefined) {
  if (weight && /^[1-9]\d{0,3}$/.test(weight)) return weight;
  const range = weight?.match(/^([1-9]\d{0,3}) ([1-9]\d{0,3})$/);
  if (range) {
    const min = Number(range[1]);
    const max = Number(range[2]);
    if (min < max && max <= 1000) return `${min} ${max}`;
  }
  return "400";
}

export function fontFaceCss(faces: FontFace[]) {
  return faces.map((face) => {
    const href = face.href.replace(/"/g, "");
    return `@font-face{font-family:${cssFamily(face.family)};src:url("${href}") format("woff2");font-weight:${fontFaceWeight(face.weight)};font-style:normal;font-display:swap;}`;
  }).join("");
}

export function fontChoices(value: string, faces: FontFace[], stored: Record<string, string>) {
  const options: Array<{ value: string; label: string }> = [
    ...GENERIC_FONTS.map((name) => ({ value: name, label: name })),
    ...SYSTEM_FONTS.map((font) => ({ value: font.value, label: font.label })),
  ];
  const seen = new Set(options.map((option) => option.value));
  for (const face of faces) {
    const stack = fontStack(face.family);
    if (seen.has(stack)) continue;
    seen.add(stack);
    const loaded = activeFace(face.family, faces, stored);
    options.push({ value: stack, label: loaded ? face.family : `${face.family} (off)` });
  }
  if (value && !seen.has(value)) options.push({ value, label: value });
  return options;
}

export function siteFontFaces(files: Array<{ id: string; name: string; weight?: string }>): FontFace[] {
  return files.filter((file) => file.name.toLowerCase().endsWith(".woff2")).map((file) => ({
    family: fontFamilyFromName(file.name),
    href: `/files/${file.id}`,
    source: "site" as const,
    fileId: file.id,
    weight: file.weight,
  }));
}
