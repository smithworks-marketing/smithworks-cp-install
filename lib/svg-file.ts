export function sanitizeSvg(source: string) {
  const text = source.replace(/^\uFEFF/, "").trim();
  if (!/<svg[\s>]/i.test(text)) return "";
  if (/<!doctype\s+html|<html[\s>]/i.test(text)) return "";
  const clean = text
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<(iframe|embed|object|link|meta)\b[^>]*>(?:[\s\S]*?<\/\1>)?/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(?:href|xlink:href|src)\s*=\s*("\s*(?:javascript|data):[^"]*"|'\s*(?:javascript|data):[^']*')/gi, "");
  return /<svg[\s>]/i.test(clean) ? clean : "";
}

export function svgSize(source: string) {
  const svg = source.match(/<svg\b[^>]*>/i)?.[0] || "";
  const width = Number(svg.match(/\bwidth\s*=\s*["']([\d.]+)/i)?.[1] || "");
  const height = Number(svg.match(/\bheight\s*=\s*["']([\d.]+)/i)?.[1] || "");
  if (width && height) return { width: Math.round(width), height: Math.round(height) };
  const box = svg.match(/\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)/i);
  if (!box) return { width: 0, height: 0 };
  return { width: Math.round(Number(box[1]) || 0), height: Math.round(Number(box[2]) || 0) };
}
