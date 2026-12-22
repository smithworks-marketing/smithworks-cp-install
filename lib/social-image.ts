export const SOCIAL_WIDTH = 1200;
export const SOCIAL_HEIGHT = 630;

export function socialImagePath(fileId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId)) return "";
  return `/files/${fileId}?social=1`;
}

export function requestOrigin(list: { get(name: string): string | null }) {
  const host = (list.get("x-forwarded-host") || list.get("host") || "").split(",")[0].trim();
  if (!host) return "";
  const forwarded = (list.get("x-forwarded-proto") || "").split(",")[0].trim();
  const proto = forwarded || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
