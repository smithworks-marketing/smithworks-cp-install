export const IMAGE_ACCEPT = "image/jpeg,.jpg,.jpeg,image/png,.png,image/webp,.webp,image/svg+xml,.svg";
export const FONT_ACCEPT = ".woff2,font/woff2";
export const VIDEO_ACCEPT = "video/mp4,.mp4,video/webm,.webm";
export const FILE_ACCEPT = `${IMAGE_ACCEPT},application/pdf,.pdf,${FONT_ACCEPT},${VIDEO_ACCEPT}`;

const MIME = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  woff2: "font/woff2",
  mp4: "video/mp4",
  webm: "video/webm",
} as const;

export type UploadKind = keyof typeof MIME;

export function uploadMime(kind: UploadKind) {
  return MIME[kind];
}

export function uploadKind(file: { name: string; type: string }): UploadKind | "" {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === "image/jpeg" || type === "image/jpg") return "jpeg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/svg+xml") return "svg";
  if (type === "application/pdf") return "pdf";
  if (type === "font/woff2" || type === "application/font-woff2") return "woff2";
  if (type === "video/mp4") return "mp4";
  if (type === "video/webm") return "webm";
  if (type && type !== "application/octet-stream" && type !== "text/xml" && type !== "text/plain" && type !== "application/xml") return "";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "jpeg";
  if (name.endsWith(".png")) return "png";
  if (name.endsWith(".webp")) return "webp";
  if (name.endsWith(".svg")) return "svg";
  if (name.endsWith(".pdf")) return "pdf";
  if (name.endsWith(".woff2")) return "woff2";
  if (name.endsWith(".mp4")) return "mp4";
  if (name.endsWith(".webm")) return "webm";
  return "";
}
