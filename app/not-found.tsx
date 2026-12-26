import { headers } from "next/headers";
import { HeadMarkup } from "@/components/HeadMarkup";
import { PageTemplate } from "@/components/PageTemplate";
import { PrivacyNotice } from "@/components/PrivacyNotice";
import { SiteErrorFrame } from "@/components/SiteErrorFrame";
import { usesAdminChrome } from "@/lib/admin-chrome";
import { activeTheme, getSetting, listFontFiles } from "@/lib/data/operations";
import { blankTemplate } from "@/lib/page-template";
import { publicHeadInner } from "@/lib/public-document";
import { notFoundForDisplay } from "@/lib/system-pages";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { elementAttributes, readPageTemplate, tagRegion } from "@/lib/theme-files";

export async function generateMetadata() {
  const stored = notFoundForDisplay(await getSetting("not_found_page").catch(() => null));
  return { title: stored.title };
}

export default async function NotFound() {
  const headerList = await headers();
  const pathname = headerList.get("x-pathname") || "";
  const stored = notFoundForDisplay(await getSetting("not_found_page").catch(() => null));
  const theme = await activeTheme().catch(() => null);
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const settings = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const fonts = themeFontPresentation(themeKey, settings, await listFontFiles().catch(() => []));
  const publicBody = tagRegion(readPageTemplate(themeKey, "page"), "body");
  const publicClass = (publicBody ? elementAttributes(publicBody.attributes).className : "") || "public-frame";
  const adminDocument = usesAdminChrome(pathname);
  const nonce = headerList.get("x-nonce") || "";
  const rawHead = adminDocument ? await publicHeadInner(pathname, themeKey, settings, fonts.fontCss) : "";
  const headTitle = stored.title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const head = rawHead.replace(/<title>[^<]*<\/title>/, `<title>${headTitle}</title>`);
  const frameBoot = `(()=>{const body=document.body;const help=body.classList.contains("help-off");body.dataset.siteError="page";body.className=${JSON.stringify(publicClass)}+(help?" help-off":"");${Object.entries(fonts.style).filter(([, value]) => value).map(([key, value]) => `body.style.setProperty(${JSON.stringify(key)},${JSON.stringify(value)});`).join("")}})();`;
  return (
    <>
      {head ? <HeadMarkup html={head} nonce={nonce} /> : null}
      {adminDocument ? <script nonce={nonce || undefined} dangerouslySetInnerHTML={{ __html: frameBoot }} /> : null}
      <SiteErrorFrame publicClass={publicClass} variables={fonts.style} />
      {adminDocument ? <PrivacyNotice /> : null}
      <PageTemplate
        content={blankTemplate()}
        html=""
        themeKey={themeKey}
        returnTo={pathname || "/"}
        fileKey="not-found"
        instances={stored.document.instances}
        bodyClass={stored.document.bodyClass}
      />
    </>
  );
}
