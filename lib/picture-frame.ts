export type PictureFit = "" | "crop" | "cover" | "full";

export type PictureFrame = {
  fit: PictureFit;
  width: string;
  height: string;
};

function pixels(value: unknown, max: number) {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 4);
  if (!digits) return "";
  const count = Math.min(max, Number(digits));
  return count ? String(count) : "";
}

export function blankPicture(): PictureFrame {
  return { fit: "", width: "", height: "" };
}

export function pictureFrame(value: unknown): PictureFrame {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const fit = row.fit === "crop" || row.fit === "cover" || row.fit === "full" ? row.fit : "";
  return { fit, width: pixels(row.width, 4000), height: pixels(row.height, 2000) };
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function pictureHtml(src: string, alt: string, frame: PictureFrame, fallback: "crop" | "full") {
  const address = src.trim();
  if (!address) return "";
  const fit = frame.fit || fallback;
  const vars = [
    frame.width ? `--sw-picture-width:${frame.width}px` : "",
    frame.height ? `--sw-picture-height:${frame.height}px` : "",
  ].filter(Boolean);
  const height = frame.height ? " is-height" : "";
  const style = vars.length ? ` style="${vars.join(";")}"` : "";
  return `<span class="sw-picture is-${fit}${height}"${style}><img src="${escapeAttr(address)}" alt="${escapeAttr(alt)}"></span>`;
}
