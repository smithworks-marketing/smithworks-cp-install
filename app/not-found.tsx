import { headers } from "next/headers";
import { PageTemplate } from "@/components/PageTemplate";
import { activeTheme, getSetting } from "@/lib/data/operations";
import { blankTemplate } from "@/lib/page-template";
import { notFoundForDisplay } from "@/lib/system-pages";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export default async function NotFound() {
  const pathname = (await headers()).get("x-pathname") || "";
  if (pathname.startsWith("/admin") || pathname.startsWith("/api")) {
    return (
      <main>
        <h1>Page not found</h1>
        <p>That screen does not exist.</p>
      </main>
    );
  }
  const stored = notFoundForDisplay(await getSetting("not_found_page").catch(() => null));
  const theme = await activeTheme().catch(() => null);
  return (
    <PageTemplate
      content={blankTemplate()}
      html=""
      themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
      returnTo={pathname || "/"}
      fileKey="not-found"
      instances={stored.document.instances}
      bodyClass={stored.document.bodyClass}
    />
  );
}
