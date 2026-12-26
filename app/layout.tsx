import "./globals.css";

export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { headers } from "next/headers";
import { CardsSliderBoot } from "@/components/CardsSliderBoot";
import { FormSubmitBoot } from "@/components/FormSubmitBoot";
import { ModalMotionBoot } from "@/components/ModalMotionBoot";
import { DocumentFrame } from "@/components/DocumentFrame";
import { SessionRefresh } from "@/components/SessionRefresh";
import { StaleBuildReload } from "@/components/StaleBuildReload";
import { GetHelp } from "@/components/GetHelp";
import { KeepAlive } from "@/components/KeepAlive";
import { activeTheme, getSetting, highestRoleRank, listFontFiles } from "@/lib/data/operations";
import { canOpenHelp } from "@/lib/extension-access";
import { helpButtonPlace } from "@/lib/help-button";
import { developmentScreenOpen } from "@/lib/development-bench";
import { canUseSearch, enabledExtensionIds, loadExtensionAccess } from "@/lib/extension-state";
import { currentPerson } from "@/lib/session";
import { EXTENSIONS, extensionForPath } from "@/lib/extensions";
import { usesAdminChrome } from "@/lib/admin-chrome";
import { DocumentChrome } from "@/components/DocumentChrome";
import { HeadMarkup } from "@/components/HeadMarkup";
import { PrivacyNotice } from "@/components/PrivacyNotice";
import { SearchDialog } from "@/components/SearchDialog";
import { VisitBeacon } from "@/components/VisitBeacon";
import { readSearchPanel } from "@/lib/search-panel";
import { canUseKeepAlive } from "@/lib/keep-alive";
import { currentPrivacy } from "@/lib/data/privacy";
import { scriptsForPath } from "@/lib/data/scripts";
import { googleTagSkipped, publicHeadInner, savedGoogleTag, usesPageTemplate } from "@/lib/public-document";
import { systemTemplateKey } from "@/lib/system-pages";
import { brandAsset } from "@/lib/theme-brand";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { loadSiteProfile } from "@/lib/site-profile";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { elementAttributes, readPageTemplate, tagRegion } from "@/lib/theme-files";

export async function generateMetadata(): Promise<Metadata> {
  const pathname = (await headers()).get("x-pathname") || "";
  const firstRun = (await headers()).get("x-first-run") === "1" && pathname === "/";
  if (usesAdminChrome(pathname) || firstRun) {
    const site = await loadSiteProfile();
    return { title: site.name, description: site.description };
  }
  return {};
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await activeTheme().catch(() => null);
  const pathname = (await headers()).get("x-pathname") || "";
  const firstRun = (await headers()).get("x-first-run") === "1" && pathname === "/";
  const enabled = await enabledExtensionIds().catch(() => new Set(EXTENSIONS.map((item) => item.id)));
  const blocked = extensionForPath(pathname);
  const developmentClosed = blocked?.id === "development" && !developmentScreenOpen();
  const extensionOff = blocked && !enabled.has(blocked.id) && !developmentClosed ? blocked : null;
  const admin = usesAdminChrome(pathname) || firstRun;
  const content = usesPageTemplate(pathname) && !extensionOff && !firstRun;
  const systemKey = admin || extensionOff ? "" : systemTemplateKey(pathname);
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const settings = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const brand = brandAsset(settings);
  const fontFiles = await listFontFiles().catch(() => []);
  const fonts = themeFontPresentation(themeKey, settings, fontFiles);
  const body = content || systemKey ? tagRegion(readPageTemplate(themeKey, systemKey || "page"), "body") : null;
  const bodyAttributes = body ? elementAttributes(body.attributes) : {};
  const publicBody = tagRegion(readPageTemplate(themeKey, "page"), "body");
  const publicClass = (publicBody ? elementAttributes(publicBody.attributes).className : "") || "public-frame";
  const nonce = (await headers()).get("x-nonce") || "";
  const head = admin ? "" : await publicHeadInner(pathname, themeKey, settings, fonts.fontCss);
  const footerScripts = !admin && content && readPageTemplate(themeKey, "page").includes("{{{footerScripts}}}") ? (await scriptsForPath(pathname)).footer : "";
  const person = await currentPerson().catch(() => null);
  const helpOff = person ? (await getSetting(`help:${person.id}`).catch(() => null)) === "off" : false;
  const helpOpen = person ? canOpenHelp(await highestRoleRank(person.id).catch(() => 0), await loadExtensionAccess().catch(() => ({}))) : false;
  const helpPlace = helpButtonPlace(await getSetting("get_help_button").catch(() => null));
  const measure = await currentPrivacy().then((privacy) => privacy.allows("analytics")).catch(() => false);
  const searchDialog = !extensionOff && await canUseSearch(person?.id || null).catch(() => false) ? await readSearchPanel().catch(() => null) : null;
  const keepAlive = !admin && !extensionOff && await canUseKeepAlive(person?.id || null).catch(() => false);
  const google = !admin && content && measure && enabled.has("google-analytics") && !(await googleTagSkipped()) ? await savedGoogleTag() : { kind: "", id: "" };
  const bodyClass = `${admin ? "admin-body" : bodyAttributes.className || publicClass}${helpOff ? " help-off" : ""}`;
  return (
    <html lang="en">
      {admin && brand.favicon ? <link rel="icon" href={brand.favicon} /> : null}
      {head ? <HeadMarkup html={head} nonce={nonce} /> : null}
      <DocumentChrome initialAdmin={admin} />
      <body className={bodyClass} style={admin ? undefined : fonts.style as CSSProperties}>
        {google.kind === "tag-manager" ? <noscript><iframe src={`https://www.googletagmanager.com/ns.html?id=${google.id}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} /></noscript> : null}
        <DocumentFrame publicClass={publicClass} variables={fonts.style} helpOff={helpOff} />
        <CardsSliderBoot />
        <FormSubmitBoot />
        <ModalMotionBoot />
        <SessionRefresh />
        <StaleBuildReload />
        {measure ? <VisitBeacon /> : null}
        {extensionOff ? (
          <main className={pathname.startsWith("/admin") ? "wrap admin-theme" : "wrap"} id="content">
            <h1>{extensionOff.name} is off</h1>
            <p>An install administrator can enable it from Settings, then Extensions.</p>
          </main>
        ) : children}
        {footerScripts ? <HeadMarkup html={footerScripts} nonce={nonce} /> : null}
        {searchDialog ? <SearchDialog title={searchDialog.modal.title} subtitle={searchDialog.modal.subtitle} placeholder={searchDialog.sections.find((item) => item.id === "query")?.placeholder || "Search"} /> : null}
        {admin ? null : <PrivacyNotice />}
        {helpOpen ? <GetHelp place={helpPlace} /> : null}
        {keepAlive ? <KeepAlive /> : null}
      </body>
    </html>
  );
}
