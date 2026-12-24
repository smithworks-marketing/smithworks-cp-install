export type BrandAssets = {
  text: string;
  light: string;
  dark: string;
  one: string;
  two: string;
  favicon: string;
  faviconIcon: "one" | "two";
};

export function fileRef(value: string) {
  if (!value) return "";
  if (value.startsWith("/") || value.startsWith("http")) return value;
  if (/^[A-Za-z0-9_-]{8,}$/.test(value)) return `/files/${value}`;
  return "";
}

export function brandAsset(settings: Record<string, string>): BrandAssets {
  const one = fileRef(settings.iconOne || "");
  const two = fileRef(settings.iconTwo || "");
  const faviconIcon = settings.faviconIcon === "two" ? "two" : "one";
  const chosen = faviconIcon === "two" ? two || one : one || two;
  return {
    text: settings.logoText || "",
    light: fileRef(settings.logoLight || "") || settings.logoImage || "",
    dark: fileRef(settings.logoDark || ""),
    one,
    two,
    favicon: chosen || (!one && !two ? settings.favicon || "" : ""),
    faviconIcon,
  };
}
