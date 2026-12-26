"use client";

import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PublicFormFields, type PublicFormSection } from "@/components/PublicForm";
import { keepPreviewHere, scrollPreviewModule } from "@/components/preview-links";
import { authorContent } from "@/lib/author-module";
import { headlinesContent, type HeadlinesContent } from "@/lib/headlines-module";
import { fiveStarContent, type FiveStarContent } from "@/lib/five-star-module";
import { renderFiveStarMarkup } from "@/lib/five-star-render";
import { renderHeadlinesMarkup } from "@/lib/headlines-render";
import { listingDate } from "@/lib/listing-render";
import { renderAuthorMarkup, SAMPLE_AUTHOR, type AuthorView } from "@/lib/author-render";
import { extraEditorPreview } from "@/lib/hooks/editor-preview";
import { cardsContent, cardsHasContent, type CardsContent } from "@/lib/cards-module";
import { listingSelection, listingTagNames, type ListingPage } from "@/lib/content-kinds";
import { initCardsSliders } from "@/lib/cards-slider";
import { renderCardsMarkup } from "@/lib/cards-render";
import { formModuleContent, type FormModuleContent } from "@/lib/form-module";
import { contentStyleClass } from "@/lib/content-style";
import { renderListingCards, renderListingList, renderListingSection } from "@/lib/listing-render";
import { formShows, formSurfaces } from "@/lib/form-render";
import { formAsHero } from "@/lib/form-module";
import { columnBlurClass, contentBoxStyle, frameStyle, headingBox, headingClass, heroContent, heroHasSurface, heroInner, heroOuter, textBoxClass, type HeroContent } from "@/lib/hero";
import { renderHeroMarkup } from "@/lib/hero-render";
import { mediaContent, type MediaContent } from "@/lib/media-module";
import { isContentModule, listingSettings, presentSettings, readPageDocument, type ContentModule } from "@/lib/page-instances";
import type { ModuleLayouts } from "@/lib/module-layouts";
import { renderRichTextMarkup } from "@/lib/rich-text-render";
import { richTextContent, richTextHasContent, type RichTextContent } from "@/lib/rich-text";
import type { SearchStudioView } from "@/lib/search-sections";
import { TryAgainButton } from "@/components/TryAgainButton";
import { readTryAgain, type TryAgain } from "@/lib/try-again";

export type PreviewModel = {
  hero: HeroContent;
  media: MediaContent;
  body: string;
  cards: CardsContent;
  listing: Record<string, unknown>;
  form: FormModuleContent;
  formTitle: string;
  formSections: PublicFormSection[];
  richText?: RichTextContent | null;
  author?: ReturnType<typeof authorContent> | null;
  headlines?: HeadlinesContent | null;
  fiveStar?: FiveStarContent | null;
  blocks?: Array<{ id: string; module: string; settings: Record<string, unknown>; formTitle: string; formSections: PublicFormSection[] }>;
  tryAgain?: TryAgain;
};

const SIZES = { xl: "100%", lg: 1100, md: 820, sm: 390 } as const;
export type PreviewSize = keyof typeof SIZES;
export const PREVIEW_WIDTH: Record<PreviewSize, number | string> = SIZES;

export function readPreview(form: HTMLFormElement, heroFallback: HeroContent, formTitles: Record<string, string>, formSections: Record<string, PublicFormSection[]> = {}): PreviewModel {
  const text = (name: string) => String(new FormData(form).get(name) || "");
  let hero = heroFallback;
  try {
    if (text("heroJson")) hero = heroContent(JSON.parse(text("heroJson")));
  } catch {
    hero = heroFallback;
  }
  let richText: RichTextContent | null = null;
  try {
    if (text("richTextJson")) richText = richTextContent(JSON.parse(text("richTextJson")));
  } catch {
    richText = null;
  }
  let author: ReturnType<typeof authorContent> | null = null;
  try {
    if (text("authorJson")) author = authorContent(JSON.parse(text("authorJson")));
  } catch {
    author = null;
  }
  let headlines: HeadlinesContent | null = null;
  try {
    if (text("headlinesJson")) headlines = headlinesContent(JSON.parse(text("headlinesJson")));
  } catch {
    headlines = null;
  }
  let fiveStar: FiveStarContent | null = null;
  try {
    if (text("fiveStarJson")) fiveStar = fiveStarContent(JSON.parse(text("fiveStarJson")));
  } catch {
    fiveStar = null;
  }
  let cards = cardsContent({});
  try {
    if (text("cardsJson")) cards = cardsContent(JSON.parse(text("cardsJson")));
  } catch {
    cards = cardsContent({});
  }
  let formModule = formModuleContent({ formId: text("formId") });
  try {
    if (text("formJson")) formModule = formModuleContent(JSON.parse(text("formJson")));
  } catch {
    formModule = formModuleContent({ formId: text("formId") });
  }
  const formId = formModule.formId;
  const document = readPageDocument(text("instancesJson"));
  const blocks = document?.instances.map((instance) => {
    const settings = presentSettings(instance);
    const id = String(settings.formId || "");
    return { id: instance.machineName, module: instance.module, settings, formTitle: formTitles[id] || "", formSections: formSections[id] || [] };
  });
  let listing: Record<string, unknown> = { source: text("listingSource") || text("listing"), display: text("listingDisplay") || "list", limit: text("listingLimit") || "5" };
  try {
    if (text("listingJson")) listing = JSON.parse(text("listingJson")) as Record<string, unknown>;
  } catch {
    listing = { source: text("listingSource") || text("listing"), display: text("listingDisplay") || "list", limit: text("listingLimit") || "5" };
  }
  let media = mediaContent({});
  try {
    if (text("mediaJson")) media = mediaContent(JSON.parse(text("mediaJson")));
  } catch {
    media = mediaContent({});
  }
  return {
    hero,
    media,
    body: text("body"),
    cards,
    listing,
    form: formModule,
    formTitle: formTitles[formId] || "",
    formSections: formSections[formId] || [],
    richText,
    author,
    headlines,
    fiveStar,
    blocks,
    tryAgain: text("tryAlign") ? readTryAgain({ enabled: text("tryShow") !== "off", text: text("tryText"), align: text("tryAlign"), alignMd: text("tryAlignMd"), alignSm: text("tryAlignSm"), style: text("tryStyle") }) : undefined,
  };
}

function HeadlinesPreview({ settings, html, layouts, profile, tags, when }: { settings: unknown; html: string; layouts: ModuleLayouts; profile: AuthorView; tags?: string[]; when?: string }) {
  const content = headlinesContent(settings);
  const markup = html.trim() ? renderHeadlinesMarkup(html, content, layouts, {
    author: profile,
    when: content.showDate ? (when ? listingDate(when) || when : "March 14, 2026 6:30 PM") : "",
    tags: content.showTags ? (tags ?? ["Sauce", "Pasta"]) : [],
    favorite: content.showFavorite ? "preview" : "off",
    pageId: "",
    returnTo: "",
  }, true) : "";
  if (!markup) {
    return (
      <section className="sw-module sw-headlines">
        <div className="container"><p className="sw-hero-placeholder">Headlines</p></div>
      </section>
    );
  }
  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}

function AuthorPreview({ settings, html, layouts, profile }: { settings: unknown; html: string; layouts: ModuleLayouts; profile: AuthorView }) {
  const markup = html.trim() ? renderAuthorMarkup(html, settings, layouts, profile, true) : "";
  if (!markup) {
    return (
      <section className="sw-module sw-author">
        <div className="container"><p className="sw-hero-placeholder">Author</p></div>
      </section>
    );
  }
  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}

function SearchPreview() {
  const outer = heroOuter();
  const inner = heroInner();
  return (
    <section className="sw-module sw-search">
      <div className={`sw-search-outer sw-width-${outer.width}`} style={frameStyle(outer)}>
        <div className={`sw-search-inner sw-width-${inner.width}`}>
          <div className="sw-search-stage">
            <p>Search</p>
            <p>To see this in action, open the page or the preview.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function CustomModulePreview({ module, settings }: { module: string; settings: unknown }) {
  const markup = extraEditorPreview(module, settings);
  if (!markup) return <section className="sw-module"><div className="container"><p className="sw-hero-placeholder">{module}</p></div></section>;
  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}

function FiveStarPreview({ settings, html, layouts }: { settings: unknown; html: string; layouts: ModuleLayouts }) {
  const markup = html.trim() ? renderFiveStarMarkup(html, settings, layouts, "", true) : "";
  if (!markup) return <section className="sw-module sw-five-star-module"><div className="container"><p className="sw-hero-placeholder">5 Star</p></div></section>;
  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}

function BlockPreview({ block, heroHtml, heroLayouts, mediaHtml, mediaLayouts, cardsHtml, cardsLayouts, richTextHtml, richTextLayouts, listingHtml, listingPages, authorHtml, authorLayouts, authorProfile, headlinesHtml, headlinesLayouts, headlineTags, headlineWhen, fiveStarHtml, fiveStarLayouts }: { block: NonNullable<PreviewModel["blocks"]>[number]; heroHtml: string; heroLayouts: ModuleLayouts; mediaHtml: string; mediaLayouts: ModuleLayouts; cardsHtml: string; cardsLayouts: ModuleLayouts; richTextHtml: string; richTextLayouts: ModuleLayouts; listingHtml: string; listingPages: ListingPage[]; authorHtml: string; authorLayouts: ModuleLayouts; authorProfile: AuthorView; headlinesHtml: string; headlinesLayouts: ModuleLayouts; headlineTags?: string[]; headlineWhen?: string; fiveStarHtml: string; fiveStarLayouts: ModuleLayouts }) {
  if (block.module === "search") return <SearchPreview />;
  if (block.module === "five-star") return <FiveStarPreview settings={block.settings} html={fiveStarHtml} layouts={fiveStarLayouts} />;
  if (!isContentModule(block.module)) return <CustomModulePreview module={block.module} settings={block.settings} />;
  if (block.module === "hero") return <HeroPreview hero={heroContent(block.settings)} html={heroHtml} layouts={heroLayouts} />;
  if (block.module === "author") return <AuthorPreview settings={block.settings} html={authorHtml} layouts={authorLayouts} profile={authorProfile} />;
  if (block.module === "headlines") return <HeadlinesPreview settings={block.settings} html={headlinesHtml} layouts={headlinesLayouts} profile={authorProfile} tags={headlineTags} when={headlineWhen} />;
  if (block.module === "cards") return <CardsPreview content={cardsContent(block.settings)} html={cardsHtml} layouts={cardsLayouts} />;
  if (block.module === "rich-text") return <RichTextPreview content={richTextContent(block.settings)} html={richTextHtml} layouts={richTextLayouts} />;
  if (block.module === "media") return <div dangerouslySetInnerHTML={{ __html: mediaHtml ? `<section class="sw-module sw-media"><div class="container"><p class="sw-hero-placeholder">Media</p></div></section>` : "" }} />;
  if (block.module === "form") {
    return <FormPreview model={{ hero: heroContent({}), media: mediaContent({}), body: "", cards: cardsContent({}), listing: { source: "", display: "list" }, form: formModuleContent(block.settings), formTitle: block.formTitle, formSections: block.formSections }} selected={false} onClick={() => undefined} />;
  }
  return <ListingPreview settings={block.settings} pages={listingPages} cardsHtml={cardsHtml} cardsLayouts={cardsLayouts} listingHtml={listingHtml} machineName={block.id} />;
}

function HeroPreview({ hero, html, layouts }: { hero: HeroContent; html: string; layouts: ModuleLayouts }) {
  if (hero.enabled === false) {
    return (
      <section className="sw-module sw-hero">
        <div className="container"><p className="sw-hero-placeholder">Hero is off</p></div>
      </section>
    );
  }
  const empty = !hero.headings.length && !hero.text && !heroHasSurface(hero) && !hero.buttons.length;
  if (empty || !html.trim()) {
    return (
      <section className="sw-module sw-hero">
        <div className="container"><p className="sw-hero-placeholder">Hero</p></div>
      </section>
    );
  }
  return <div dangerouslySetInnerHTML={{ __html: renderHeroMarkup(html, hero, layouts, true) }} />;
}

function RichTextPreview({ content, html, layouts }: { content: RichTextContent; html: string; layouts: ModuleLayouts }) {
  if (content.enabled === false) {
    return (
      <section className="sw-module sw-rich-text">
        <div className="container"><p className="sw-hero-placeholder">Rich text is off</p></div>
      </section>
    );
  }
  if (!richTextHasContent(content) || !html.trim()) {
    return (
      <section className="sw-module sw-rich-text">
        <div className="container"><p className="sw-hero-placeholder">Rich text</p></div>
      </section>
    );
  }
  return <div dangerouslySetInnerHTML={{ __html: renderRichTextMarkup(html, content, layouts, true) }} />;
}

function ListingPreview({ settings, pages, cardsHtml, cardsLayouts, listingHtml, machineName }: { settings: Record<string, unknown>; pages: ListingPage[]; cardsHtml: string; cardsLayouts: ModuleLayouts; listingHtml: string; machineName: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const listing = listingSettings(settings);
  const picked = listingSelection(String(listing.source || ""), String(listing.limit || "5"), pages, listingTagNames(listing.tags), 1, listing.pager === true);
  const views = picked.items.map((item) => ({ href: item.href, title: item.title, text: item.text, image: item.image, author: item.author, publishedAt: item.publishedAt, tags: item.tags }));
  const pager = listing.pager === true && picked.pages > 1 ? { page: picked.page, pages: picked.pages, path: "/", key: machineName } : undefined;
  const markup = listing.display === "cards"
    ? renderListingCards(cardsHtml, cardsLayouts, listing, views, pager, true)
    : listing.display === "section"
      ? renderListingSection(listing, views, pager)
      : renderListingList(listing, views, pager);
  useEffect(() => {
    if (ref.current) initCardsSliders(ref.current);
  });
  if (listing.enabled === false) {
    return (
      <section className="sw-module sw-listing">
        <div className="container"><p className="sw-hero-placeholder">Listing is off</p></div>
      </section>
    );
  }
  if (!markup) {
    return (
      <section className="sw-module sw-listing">
        <div className="container"><p className="sw-hero-placeholder">Listing</p></div>
      </section>
    );
  }
  return <div ref={ref} dangerouslySetInnerHTML={{ __html: markup }} />;
}

function CardsPreview({ content, html, layouts }: { content: CardsContent; html: string; layouts: ModuleLayouts }) {
  const ref = useRef<HTMLDivElement>(null);
  const markup = cardsHasContent(content) && html.trim() ? renderCardsMarkup(html, content, layouts, true) : "";
  useEffect(() => {
    if (ref.current) initCardsSliders(ref.current);
  });
  if (content.enabled === false) {
    return (
      <section className="sw-module sw-cards">
        <div className="container"><p className="sw-hero-placeholder">Cards is off</p></div>
      </section>
    );
  }
  if (!markup) {
    return (
      <section className="sw-module sw-cards">
        <div className="container"><p className="sw-hero-placeholder">Cards</p></div>
      </section>
    );
  }
  return <div ref={ref} dangerouslySetInnerHTML={{ __html: markup }} />;
}

function PreviewDocument({ model, selected, onSelect, heroHtml, heroLayouts, mediaHtml, mediaLayouts, cardsHtml, cardsLayouts, richTextHtml, richTextLayouts, listingHtml, listingPages, authorHtml, authorLayouts, authorProfile, headlinesHtml, headlinesLayouts, headlineTags, headlineWhen, fiveStarHtml, fiveStarLayouts, richTextOnly, only }: { model: PreviewModel; selected: string; onSelect: (id: string) => void; heroHtml: string; heroLayouts: ModuleLayouts; mediaHtml: string; mediaLayouts: ModuleLayouts; cardsHtml: string; cardsLayouts: ModuleLayouts; richTextHtml: string; richTextLayouts: ModuleLayouts; listingHtml: string; listingPages: ListingPage[]; authorHtml: string; authorLayouts: ModuleLayouts; authorProfile: AuthorView; headlinesHtml: string; headlinesLayouts: ModuleLayouts; headlineTags?: string[]; headlineWhen?: string; fiveStarHtml: string; fiveStarLayouts: ModuleLayouts; richTextOnly: boolean; only?: string }) {
  if (only === "hero") return <div data-preview-module="hero"><HeroPreview hero={model.hero} html={heroHtml} layouts={heroLayouts} /></div>;
  if (only === "cards") return <div data-preview-module="cards"><CardsPreview content={model.cards} html={cardsHtml} layouts={cardsLayouts} /></div>;
  if (only === "rich-text") {
    return model.richText ? <div data-preview-module="rich-text"><RichTextPreview content={model.richText} html={richTextHtml} layouts={richTextLayouts} /></div> : <section className="sw-module sw-rich-text"><div className="container"><p className="sw-hero-placeholder">Rich text</p></div></section>;
  }
  if (only === "form") return <FormPreview model={model} selected={false} onClick={() => undefined} />;
  if (only === "media") return <section className="sw-module sw-media"><div className="container"><p className="sw-hero-placeholder">Media</p></div></section>;
  if (only === "listing") return <ListingPreview settings={model.listing} pages={listingPages} cardsHtml={cardsHtml} cardsLayouts={cardsLayouts} listingHtml={listingHtml} machineName="Listing-1" />;
  if (only === "author") return <AuthorPreview settings={model.author || authorContent({})} html={authorHtml} layouts={authorLayouts} profile={authorProfile} />;
  if (only === "headlines") return <HeadlinesPreview settings={model.headlines || headlinesContent({})} html={headlinesHtml} layouts={headlinesLayouts} profile={authorProfile} tags={headlineTags} when={headlineWhen} />;
  if (only === "five-star") return <FiveStarPreview settings={model.fiveStar || fiveStarContent({})} html={fiveStarHtml} layouts={fiveStarLayouts} />;
  if (only === "search") return <SearchPreview />;
  if (only && !isContentModule(only)) return <CustomModulePreview module={only} settings={model.blocks?.[0]?.settings || {}} />;
  if (richTextOnly && model.richText) {
    return (
      <div data-preview-module="rich-text" className={selected === "rich-text" ? "is-editing" : ""} onClick={(event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("a, button")) event.preventDefault();
        onSelect("rich-text");
      }}>
        <RichTextPreview content={model.richText} html={richTextHtml} layouts={richTextLayouts} />
      </div>
    );
  }
  const choose = (id: string) => (event: ReactMouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, button")) event.preventDefault();
    onSelect(id);
  };
  if (model.blocks) {
    return (
      <>
        {model.blocks.map((block) => (
          <div key={block.id} data-preview-module={block.id} className={selected === block.id ? "is-editing" : ""} onClick={choose(block.id)}>
            <BlockPreview block={block} heroHtml={heroHtml} heroLayouts={heroLayouts} mediaHtml={mediaHtml} mediaLayouts={mediaLayouts} cardsHtml={cardsHtml} cardsLayouts={cardsLayouts} richTextHtml={richTextHtml} richTextLayouts={richTextLayouts} listingHtml={listingHtml} listingPages={listingPages} authorHtml={authorHtml} authorLayouts={authorLayouts} authorProfile={authorProfile} headlinesHtml={headlinesHtml} headlinesLayouts={headlinesLayouts} headlineTags={headlineTags} headlineWhen={headlineWhen} fiveStarHtml={fiveStarHtml} fiveStarLayouts={fiveStarLayouts} />
          </div>
        ))}
        {model.tryAgain ? <TryAgainButton tryAgain={model.tryAgain} admin={false} onClick={() => undefined} /> : null}
      </>
    );
  }
  return (
    <>
      <div data-preview-module="hero" className={selected === "hero" ? "is-editing" : ""} onClick={choose("hero")}>
        <HeroPreview hero={model.hero} html={heroHtml} layouts={heroLayouts} />
      </div>
      <div data-preview-module="cards" className={selected === "cards" ? "is-editing" : ""} onClick={choose("cards")}>
        <CardsPreview content={model.cards} html={cardsHtml} layouts={cardsLayouts} />
      </div>
      {model.richText ? (
        <div data-preview-module="rich-text" className={selected === "rich-text" ? "is-editing" : ""} onClick={choose("rich-text")}>
          <RichTextPreview content={model.richText} html={richTextHtml} layouts={richTextLayouts} />
        </div>
      ) : (
        <section data-preview-module="rich-text" className={`sw-module sw-rich-text${selected === "rich-text" ? " is-editing" : ""}`} onClick={choose("rich-text")}>
          <div className="container">
            {model.body.trim() ? <div dangerouslySetInnerHTML={{ __html: model.body }} /> : <p className="sw-hero-placeholder">Rich text</p>}
          </div>
        </section>
      )}
      <FormPreview model={model} selected={selected === "form"} onClick={choose("form")} />
    </>
  );
}

function FormPreview({ model, selected, onClick }: { model: PreviewModel; selected: boolean; onClick: (event: ReactMouseEvent) => void }) {
  if (model.form.enabled === false) {
    return (
      <section data-preview-module="form" className={`sw-module sw-form${selected ? " is-editing" : ""}`} onClick={onClick}>
        <p className="sw-hero-placeholder">Form is off</p>
      </section>
    );
  }
  if (!formShows(model.form, Boolean(model.formTitle))) {
    return (
      <section data-preview-module="form" className={`sw-module sw-form${selected ? " is-editing" : ""}`} onClick={onClick}>
        <p className="sw-hero-placeholder">Form</p>
      </section>
    );
  }
  const frame = formSurfaces(model.form);
  const hero = formAsHero(model.form);
  const blur = columnBlurClass(model.form.columnBlur);
  const boxAlign = textBoxClass(model.form.textBoxAlign);
  return (
    <section data-preview-module="form" className={`${frame.sectionClass}${selected ? " is-editing" : ""}`} style={frame.sectionStyle} onClick={onClick}>
      <div className={frame.outerClass} style={frame.outerStyle}>
        {frame.overlay ? <span className="sw-form-overlay" aria-hidden="true" /> : null}
        <div className={frame.innerClass} style={frame.innerStyle}>
          {frame.innerOverlay ? <span className="sw-form-overlay" aria-hidden="true" /> : null}
          <div className={`sw-form-box${blur ? ` ${blur}` : ""}`} style={contentBoxStyle(hero)}>
            {model.form.headings.some((heading) => heading.text.trim()) || model.form.text.trim() ? (
              <div className={`sw-form-copy sw-align-${model.form.textAlign}`}>
                {model.form.headings.filter((heading) => heading.text.trim()).map((heading, index) => {
                  const Tag = heading.level === "p" ? "p" : heading.level;
                  return <Tag key={index} className={headingClass(heading)} style={headingBox(heading)}>{heading.text}</Tag>;
                })}
                {model.form.text.trim() ? <div className={`sw-form-text ${contentStyleClass(model.form.textStyle)}${boxAlign ? ` ${boxAlign}` : ""}`} dangerouslySetInnerHTML={{ __html: model.form.text }} /> : null}
              </div>
            ) : null}
            {model.formTitle ? (
              <form className="sw-form" onSubmit={(event) => event.preventDefault()}>
                {model.formSections.map((section) => (
                  <div key={section.id} className={`sw-form-section${section.lg === 2 ? " is-lg-2" : ""}${section.md === 2 ? " is-md-2" : ""}${section.sm === 2 ? " is-sm-2" : ""}`}>
                    <PublicFormFields fields={section.fields} idPrefix={`preview-${section.id}`} rows={false} />
                  </div>
                ))}
                <div className={`sw-form-actions sw-align-${model.form.buttonAlign}`}>
                  <button className="btn btn-primary" type="submit">Send</button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

export function EditorPreview({
  width,
  size = "xl",
  themeVars,
  bootstrapCss = "",
  fontCss = "",
  themeCss = "",
  model,
  selected,
  onSelect,
  heroHtml,
  heroLayouts,
  mediaHtml = "",
  mediaLayouts = { defaultLayout: "", layouts: [] },
  cardsHtml = "",
  cardsLayouts = { defaultLayout: "", layouts: [] },
  richTextHtml = "",
  richTextLayouts = { defaultLayout: "", layouts: [] },
  listingHtml = "",
  listingPages = [],
  authorHtml = "",
  authorLayouts = { defaultLayout: "default", layouts: [{ id: "default", name: "Default" }] },
  authorProfile = SAMPLE_AUTHOR,
  headlinesHtml = "",
  headlinesLayouts = { defaultLayout: "default", layouts: [{ id: "default", name: "Default" }] },
  fiveStarHtml = "",
  fiveStarLayouts = { defaultLayout: "default", layouts: [{ id: "default", name: "Default" }] },
  headlineTags,
  headlineWhen = "",
  richTextOnly = false,
  only,
}: {
  width: number | string;
  size?: PreviewSize;
  themeVars: Record<string, string>;
  bootstrapCss?: string;
  fontCss?: string;
  themeCss?: string;
  model: PreviewModel;
  selected: string;
  onSelect: (id: string) => void;
  heroHtml: string;
  heroLayouts: ModuleLayouts;
  mediaHtml?: string;
  mediaLayouts?: ModuleLayouts;
  cardsHtml?: string;
  cardsLayouts?: ModuleLayouts;
  richTextHtml?: string;
  richTextLayouts?: ModuleLayouts;
  listingHtml?: string;
  listingPages?: ListingPage[];
  authorHtml?: string;
  authorLayouts?: ModuleLayouts;
  authorProfile?: AuthorView;
  headlinesHtml?: string;
  headlinesLayouts?: ModuleLayouts;
  fiveStarHtml?: string;
  fiveStarLayouts?: ModuleLayouts;
  headlineTags?: string[];
  headlineWhen?: string;
  richTextOnly?: boolean;
  only?: string;
  searchStudio?: SearchStudioView | null;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const root = useRef<Root | null>(null);
  const mountRef = useRef<HTMLElement | null>(null);
  const fontStyle = useRef<HTMLStyleElement | null>(null);
  const themeStyle = useRef<HTMLStyleElement | null>(null);
  const bootstrapRef = useRef(bootstrapCss);
  const fontRef = useRef(fontCss);
  const themeRef = useRef(themeCss);
  bootstrapRef.current = bootstrapCss;
  fontRef.current = fontCss;
  themeRef.current = themeCss;
  const modelRef = useRef(model);
  const selectedRef = useRef(selected);
  const selectRef = useRef(onSelect);
  const heroHtmlRef = useRef(heroHtml);
  const heroLayoutsRef = useRef(heroLayouts);
  const mediaHtmlRef = useRef(mediaHtml);
  const mediaLayoutsRef = useRef(mediaLayouts);
  const cardsHtmlRef = useRef(cardsHtml);
  const cardsLayoutsRef = useRef(cardsLayouts);
  const sizeRef = useRef(size);
  const richTextHtmlRef = useRef(richTextHtml);
  const richTextLayoutsRef = useRef(richTextLayouts);
  const listingHtmlRef = useRef(listingHtml);
  const listingPagesRef = useRef(listingPages);
  const authorHtmlRef = useRef(authorHtml);
  const authorLayoutsRef = useRef(authorLayouts);
  const authorProfileRef = useRef(authorProfile);
  const headlinesHtmlRef = useRef(headlinesHtml);
  const headlinesLayoutsRef = useRef(headlinesLayouts);
  const fiveStarHtmlRef = useRef(fiveStarHtml);
  const fiveStarLayoutsRef = useRef(fiveStarLayouts);
  const headlineTagsRef = useRef(headlineTags);
  const headlineWhenRef = useRef(headlineWhen);
  const richTextOnlyRef = useRef(richTextOnly);
  const onlyRef = useRef(only);
  const panelPick = useRef("");
  modelRef.current = model;
  selectedRef.current = selected;
  selectRef.current = onSelect;
  heroHtmlRef.current = heroHtml;
  heroLayoutsRef.current = heroLayouts;
  mediaHtmlRef.current = mediaHtml;
  mediaLayoutsRef.current = mediaLayouts;
  cardsHtmlRef.current = cardsHtml;
  cardsLayoutsRef.current = cardsLayouts;
  sizeRef.current = size;
  richTextHtmlRef.current = richTextHtml;
  richTextLayoutsRef.current = richTextLayouts;
  listingHtmlRef.current = listingHtml;
  listingPagesRef.current = listingPages;
  authorHtmlRef.current = authorHtml;
  authorLayoutsRef.current = authorLayouts;
  authorProfileRef.current = authorProfile;
  headlinesHtmlRef.current = headlinesHtml;
  headlinesLayoutsRef.current = headlinesLayouts;
  fiveStarHtmlRef.current = fiveStarHtml;
  fiveStarLayoutsRef.current = fiveStarLayouts;
  headlineTagsRef.current = headlineTags;
  headlineWhenRef.current = headlineWhen;
  richTextOnlyRef.current = richTextOnly;
  onlyRef.current = only;
  function paint() {
    root.current?.render(
      <PreviewDocument
        model={modelRef.current}
        selected={selectedRef.current}
        onSelect={(id) => selectRef.current(id)}
        heroHtml={heroHtmlRef.current}
        heroLayouts={heroLayoutsRef.current}
        mediaHtml={mediaHtmlRef.current}
        mediaLayouts={mediaLayoutsRef.current}
        cardsHtml={cardsHtmlRef.current}
        cardsLayouts={cardsLayoutsRef.current}
        richTextHtml={richTextHtmlRef.current}
        richTextLayouts={richTextLayoutsRef.current}
        listingHtml={listingHtmlRef.current}
        listingPages={listingPagesRef.current}
        authorHtml={authorHtmlRef.current}
        authorLayouts={authorLayoutsRef.current}
        authorProfile={authorProfileRef.current}
        headlinesHtml={headlinesHtmlRef.current}
        headlinesLayouts={headlinesLayoutsRef.current}
        fiveStarHtml={fiveStarHtmlRef.current}
        fiveStarLayouts={fiveStarLayoutsRef.current}
        headlineTags={headlineTagsRef.current}
        headlineWhen={headlineWhenRef.current}
        richTextOnly={richTextOnlyRef.current}
        only={onlyRef.current}
      />,
    );
  }
  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return;
    const boot = () => {
      const doc = iframe.contentDocument;
      if (!doc?.body || root.current) return;
      const floor = doc.createElement("style");
      floor.textContent = bootstrapRef.current;
      doc.head.appendChild(floor);
      const theme = doc.createElement("style");
      theme.textContent = themeRef.current;
      doc.head.appendChild(theme);
      themeStyle.current = theme;
      const faces = doc.createElement("style");
      faces.textContent = fontRef.current;
      doc.head.appendChild(faces);
      fontStyle.current = faces;
      const extra = doc.createElement("style");
      extra.textContent = ".public-frame .is-editing { outline: 2px solid #0072b2; outline-offset: -2px; } .public-frame [data-preview-module] { cursor: pointer; } .public-frame .sw-search, .public-frame .sw-search-outer { display: flex; flex-direction: column; width: 100%; box-sizing: border-box; } .public-frame .sw-search-stage { padding: 0.85rem 1rem; background: var(--panel, #fff); color: var(--body_color, #182120); border: 1px solid var(--borders, var(--line, #d7dcd9)); border-radius: 8px; } .public-frame .sw-search-stage p { margin: 0; } .public-frame .sw-search-stage p + p { margin-top: 0.35rem; } .could-not-load-try { display: flex; margin: 1rem 0 0; } .could-not-load-try.sw-align-left { justify-content: flex-start; } .could-not-load-try.sw-align-center { justify-content: center; } .could-not-load-try.sw-align-right { justify-content: flex-end; } .public-frame[data-preview-size=\"md\"] .could-not-load-try.sw-align-md-left { justify-content: flex-start; } .public-frame[data-preview-size=\"md\"] .could-not-load-try.sw-align-md-center { justify-content: center; } .public-frame[data-preview-size=\"md\"] .could-not-load-try.sw-align-md-right { justify-content: flex-end; } .public-frame[data-preview-size=\"sm\"] .could-not-load-try.sw-align-sm-left { justify-content: flex-start; } .public-frame[data-preview-size=\"sm\"] .could-not-load-try.sw-align-sm-center { justify-content: center; } .public-frame[data-preview-size=\"sm\"] .could-not-load-try.sw-align-sm-right { justify-content: flex-end; }";
      doc.head.appendChild(extra);
      doc.body.style.margin = "0";
      keepPreviewHere(doc);
      const mount = doc.createElement("div");
      mount.className = "public-frame";
      mount.dataset.previewSize = sizeRef.current;
      mountRef.current = mount;
      for (const [key, value] of Object.entries(themeVars)) mount.style.setProperty(key, value);
      doc.body.appendChild(mount);
      root.current = createRoot(mount);
      paint();
    };
    iframe.addEventListener("load", boot);
    boot();
    return () => {
      iframe.removeEventListener("load", boot);
      root.current?.unmount();
      root.current = null;
    };
  }, [themeVars]);
  useEffect(() => {
    const form = frame.current?.closest("form");
    if (!form) return;
    const mark = (event: Event) => {
      panelPick.current = String((event as CustomEvent<string>).detail || "");
    };
    form.addEventListener("studio-module", mark);
    return () => form.removeEventListener("studio-module", mark);
  }, []);
  useEffect(() => {
    if (fontStyle.current) fontStyle.current.textContent = fontCss;
    if (themeStyle.current) themeStyle.current.textContent = themeCss;
    if (mountRef.current) mountRef.current.dataset.previewSize = size;
    paint();
    const id = panelPick.current;
    if (!id || id !== selectedRef.current) return;
    const iframe = frame.current;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        const doc = iframe?.contentDocument;
        if (!doc) return;
        scrollPreviewModule(doc, id);
        if (panelPick.current === id) panelPick.current = "";
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  });
  return <iframe ref={frame} title="Page preview" style={{ width }} />;
}
