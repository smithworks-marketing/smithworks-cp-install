import fs from "node:fs";
import path from "node:path";
import { themeStylesheet } from "@/lib/theme-files";

export function themePublicCss(themeKey: string) {
  return themeStylesheet(themeKey);
}

export function publicBootstrapCss() {
  return fs.readFileSync(path.join(process.cwd(), "core", "bootstrap-public.css"), "utf8");
}
