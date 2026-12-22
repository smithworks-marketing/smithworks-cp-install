export const GRADIENT_DIRECTIONS = [
  ["to top", "Top"],
  ["to right", "Right"],
  ["to bottom", "Bottom"],
  ["to left", "Left"],
  ["to top right", "Top right"],
  ["to bottom right", "Bottom right"],
  ["to bottom left", "Bottom left"],
  ["to top left", "Top left"],
] as const;

export function normalizeHex(value: string) {
  const short = value.trim().match(/^#([0-9a-fA-F]{3})$/);
  if (short) return `#${short[1].split("").map((part) => part + part).join("").toLowerCase()}`;
  const full = value.trim().match(/^#([0-9a-fA-F]{6})$/);
  return full ? `#${full[1].toLowerCase()}` : "";
}

export function readGradient(value: string) {
  const body = value.trim().match(/^linear-gradient\((.*)\)$/i)?.[1]?.trim();
  if (!body) return null;
  const known = GRADIENT_DIRECTIONS.map(([direction]) => direction).sort((a, b) => b.length - a.length);
  const direction = known.find((item) => body.toLowerCase().startsWith(item));
  if (!direction) return null;
  const colors = body.slice(direction.length).replace(/^\s*,\s*/, "").split(",").flatMap((part) => {
    const color = normalizeHex(part.trim().split(/\s+/)[0] || "");
    return color ? [color] : [];
  });
  if (colors.length < 2) return null;
  return { direction, colors };
}

export function writeGradient(direction: string, colors: string[]) {
  return `linear-gradient(${direction}, ${colors.join(", ")})`;
}
