import { cardsContent } from "./cards-module";
import { activeTheme } from "./data/operations";
import { formModuleContent } from "./form-module";
import { heroContent } from "./hero";
import { mediaContent } from "./media-module";
import type { ContentModule } from "./page-instances";
import { SAMPLE_AUTHOR } from "./author-render";
import { renderAuthorModule, renderCardsModule, renderFormModule, renderHeadlinesModule, renderHeroModule, renderListingModule, renderMediaModule, renderRichTextDocument } from "./public-modules";
import { richTextContent } from "./rich-text";
import { DEFAULT_THEME_KEY } from "./theme-fields";

export async function placedModuleHtml(module: ContentModule, settings: Record<string, unknown>) {
  const theme = await activeTheme().catch(() => null);
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  if (module === "hero") return renderHeroModule(themeKey, heroContent(settings), false);
  if (module === "cards") return renderCardsModule(themeKey, cardsContent(settings), false);
  if (module === "rich-text") return renderRichTextDocument(themeKey, richTextContent(settings), false);
  if (module === "media") return renderMediaModule(themeKey, mediaContent(settings), false);
  if (module === "author") return renderAuthorModule(themeKey, settings, SAMPLE_AUTHOR, false);
  if (module === "headlines") return renderHeadlinesModule(themeKey, settings, { author: SAMPLE_AUTHOR, when: "March 14, 2026 6:30 PM", tags: ["Sauce", "Pasta"], favorite: "preview", pageId: "", returnTo: "" }, true);
  if (module === "form") {
    return renderFormModule(themeKey, formModuleContent(settings), { success: "", sent: false, error: "", returnTo: "", sections: [] });
  }
  return renderListingModule(themeKey, String(settings.display || "list"), []);
}
