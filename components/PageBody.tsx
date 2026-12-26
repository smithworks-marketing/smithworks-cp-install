import type { ReactNode } from "react";
import { GlobalFooter } from "@/components/GlobalFooter";
import { GlobalHeader } from "@/components/GlobalHeader";
import { PageTemplate } from "@/components/PageTemplate";
import { listDataRows, listPublicPages } from "@/lib/data/operations";
import { keepOpenPages } from "@/lib/menu";
import { currentPerson } from "@/lib/session";
import { enabledExtensionIds } from "@/lib/extension-state";
import { readPageDocument } from "@/lib/page-instances";
import { blankTemplate, readTemplate } from "@/lib/page-template";
import { renderModuleHtml } from "@/lib/render-module";
import { withSiteTokens } from "@/lib/site-tokens";

function escapeText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

type ModuleBlock = { type?: string; html?: string; source?: string; limit?: number; tableId?: string; outer?: { background?: string; padding?: string }; inner?: { width?: string } };
type SectionBlock = { modules?: ModuleBlock[] };

export async function PageBody({ html, sections, themeKey, companyId, returnTo = "/", sent = false, error = "", hideHeader = false, hideFooter = false, lead, listingPages = {}, authorId = "", authorName = "", pageId = "", tags = [], publishedAt = "" }: { html: string; sections?: string | null; themeKey: string; companyId?: string | null; returnTo?: string; sent?: boolean; error?: string; hideHeader?: boolean; hideFooter?: boolean; lead?: ReactNode; listingPages?: Record<string, number>; authorId?: string; authorName?: string; pageId?: string; tags?: string[]; publishedAt?: string }) {
  const document = readPageDocument(sections || null);
  if (document) {
    return <PageTemplate authorId={authorId} authorName={authorName} bodyClass={document.bodyClass} companyId={companyId} content={blankTemplate()} error={error} hideFooter={hideFooter} hideHeader={hideHeader} html={html} instances={document.instances} lead={lead} listingPages={listingPages} pageId={pageId} publishedAt={publishedAt} returnTo={returnTo} sent={sent} tags={tags} themeKey={themeKey} />;
  }
  const template = readTemplate(sections || null);
  if (template) {
    return <PageTemplate companyId={companyId} content={template} error={error} hideFooter={hideFooter} hideHeader={hideHeader} html={html} lead={lead} returnTo={returnTo} sent={sent} themeKey={themeKey} />;
  }
  let parsed: SectionBlock[] = [];
  if (sections) {
    try {
      const value = JSON.parse(sections) as SectionBlock[];
      if (Array.isArray(value)) parsed = value;
    } catch {
      parsed = [];
    }
  }
  if (!parsed.length) {
    return <div dangerouslySetInnerHTML={{ __html: await withSiteTokens(renderModuleHtml(themeKey, html)) }} />;
  }
  const extensions = await enabledExtensionIds();
  const rendered = await Promise.all(parsed.map(async (section) => {
    const modules = await Promise.all((section.modules || []).map(async (module) => {
      let htmlBody = await withSiteTokens(renderModuleHtml(themeKey, module.html || ""));
      if (module.type === "listing" && module.source === "pages") {
        const reader = await currentPerson();
        const pages = (await keepOpenPages(await listPublicPages(), reader?.id || null)).slice(0, Number(module.limit || 5));
        htmlBody = `<ul>${pages.map((item) => `<li><a href="${item.is_homepage ? "/" : `/${escapeText(String(item.slug))}`}">${escapeText(String(item.title))}</a></li>`).join("")}</ul>`;
      }
      if (module.type === "listing" && module.source === "table" && companyId && module.tableId && extensions.has("data-tables")) {
        const rows = (await listDataRows(String(module.tableId), companyId)).slice(0, Number(module.limit || 5));
        htmlBody = `<ul>${rows.map((row) => `<li>${escapeText(row.values_json)}</li>`).join("")}</ul>`;
      }
      return { module, htmlBody };
    }));
    return { section, modules };
  }));
  return (
    <>
      {hideHeader ? <GlobalHeader suppressed /> : <GlobalHeader />}
      <div className="container py-4">{lead}</div>
      {rendered.map(({ modules }, index) => (
        <section className="sw-module" key={index}>
          <div className="container">
            {modules.map(({ module, htmlBody }, moduleIndex) => (
              htmlBody ? <div key={moduleIndex} className={module.type === "listing" ? "sw-listing" : undefined} dangerouslySetInnerHTML={{ __html: htmlBody }} /> : null
            ))}
          </div>
        </section>
      ))}
      {hideFooter ? null : <GlobalFooter />}
    </>
  );
}
