import { NextResponse } from "next/server";
import { activeTheme } from "@/lib/data/operations";
import { themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export async function GET() {
  const theme = await activeTheme().catch(() => null);
  const css = themePublicCss(theme?.theme_key || DEFAULT_THEME_KEY);
  return new NextResponse(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
