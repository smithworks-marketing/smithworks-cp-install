import { CatalogTabs } from "@/components/CatalogTabs";
import { enabledExtensionIds } from "@/lib/extension-state";
import { listModuleDefaults } from "@/lib/data/templates";
import { cardsContent, type CardsContent } from "@/lib/cards-module";
import { formModuleContent, type FormModuleContent } from "@/lib/form-module";
import { heroContent, type HeroContent } from "@/lib/hero";
import { mediaContent, type MediaContent } from "@/lib/media-module";
import { codeStandard, MODULE_STEMS, parseSettings, type ContentModule } from "@/lib/page-instances";
import { offeredContentModules } from "@/lib/removal";
import { SAMPLE_AUTHOR } from "@/lib/author-render";
import { renderAuthorModule, renderCardsModule, renderFiveStarModule, renderFormModule, renderHeadlinesModule, renderHeroModule, renderListingModule, renderMediaModule, renderRecipeModule, renderRichTextDocument } from "@/lib/public-modules";
import { richTextContent, type RichTextContent } from "@/lib/rich-text";
import { studioAssets } from "@/lib/studio-assets";

export default async function ModulesIndex() {
  const [assets, defaults, enabled, modules] = await Promise.all([studioAssets(), listModuleDefaults(), enabledExtensionIds(), offeredContentModules()]);
  const paths = new Map(assets.pages.map((page) => [page.id, page.address]));
  const listingItems = assets.pages.filter((page) => page.status === "published").slice(0, 4).map((page) => ({ href: page.address, title: page.title }));
  const vars = Object.entries(assets.themeVars).map(([key, value]) => `${key}:${value.replace(/"/g, "'")}`).join(";");
  return (
    <main>
      <h1>Modules</h1>
      <CatalogTabs kind="modules" current="page" email={enabled.has("notifications")} />
      <p>Each module here is the site default. A new module on a template or a page starts from this. Changing it leaves templates and pages as they are.</p>
      <div className="module-cards">
        {modules.map((module) => {
          const name = MODULE_STEMS[module].replace("-", " ");
          const settings = parseSettings(module, defaults[module] || codeStandard(module));
          const body = moduleMarkup(module, settings, assets.themeKey, paths, assets.formSections, listingItems);
          const preview = `<!DOCTYPE html><html><head><meta name="viewport" content="width=1100"><link rel="stylesheet" href="/admin/module-preview"></head><body class="public-frame" data-preview-size="lg" style="${vars}">${body}</body></html>`;
          return (
            <a key={module} className="module-card" href={`/admin/modules/${module}`} aria-label={`Edit ${name}`}>
              <span className="module-card-name">{name}</span>
              <span className="module-card-stage">
                <iframe title="" srcDoc={preview} scrolling="no" tabIndex={-1} />
              </span>
            </a>
          );
        })}
      </div>
    </main>
  );
}

function moduleMarkup(
  module: ContentModule,
  settings: Record<string, unknown>,
  themeKey: string,
  paths: ReadonlyMap<string, string>,
  formSections: Awaited<ReturnType<typeof studioAssets>>["formSections"],
  listingItems: Array<{ href: string; title: string }>,
) {
  if (module === "hero") return renderHeroModule(themeKey, heroContent(settings), true, paths);
  if (module === "cards") return renderCardsModule(themeKey, cardsContent(settings) as CardsContent, true, paths);
  if (module === "rich-text") return renderRichTextDocument(themeKey, richTextContent(settings) as RichTextContent, true);
  if (module === "media") return renderMediaModule(themeKey, mediaContent(settings) as MediaContent, true, paths);
  if (module === "author") return renderAuthorModule(themeKey, settings, SAMPLE_AUTHOR, true);
  if (module === "headlines") return renderHeadlinesModule(themeKey, settings, { author: SAMPLE_AUTHOR, when: "March 14, 2026 6:30 PM", tags: ["Sauce", "Pasta"], favorite: "preview", pageId: "", returnTo: "" }, true);
  if (module === "recipe") return renderRecipeModule(themeKey, settings, { title: "Recipe", image: "", pageId: "" }, true);
  if (module === "five-star") return renderFiveStarModule(themeKey, settings, "", true);
  if (module === "search") return "";
  if (module === "form") {
    const content = formModuleContent(settings) as FormModuleContent;
    return renderFormModule(themeKey, content, {
      success: "",
      sent: false,
      error: "",
      returnTo: "",
      sections: formSections[content.formId] || [],
    });
  }
  const source = String(settings.source || "");
  const items = source === "pages" ? listingItems : [];
  return renderListingModule(themeKey, String(settings.display || "list"), items);
}
