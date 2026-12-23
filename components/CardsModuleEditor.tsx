"use client";

import { useEffect, useState } from "react";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import {
  BorderFields,
  BoxFields,
  BoxSpaceFields,
  ButtonFields,
  CoverFields,
  Group,
  HeadingFields,
  HeightFields,
  PaintFields,
  PictureFields,
  Repeater,
  ResetModule,
  SwitchRow,
  Tip,
  keepScroll,
  type CoverValue,
} from "@/components/HeroEditor";
import { useGroupOpen } from "@/components/ModuleGroup";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { TextAlignRow } from "@/components/TextAlignRow";
import { blankCard, blankCardHeading, cardsContent, type CardLook, type CardPiece, type CardsContent, type RowChoice, type RowCount } from "@/lib/cards-module";
import { CONTENT_STYLE_LABELS, CONTENT_STYLES, contentStyle, contentStyleClass } from "@/lib/content-style";
import {
  ALIGNS,
  COLUMN_BLURS,
  THEME_COLORS,
  blankButton,
  blankHeading,
  colorLabel,
  contentCanvasDark,
  contentTextColor,
  type Align,
  type ColumnBlur,
  type HeroPaint,
  type ThemeColor,
} from "@/lib/hero";
import { moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";

const COUNTS: RowCount[] = ["1", "2", "3", "4", "6"];

function cardLabel(card: CardPiece) {
  return card.name.trim() || card.headings.find((heading) => heading.text.trim())?.text || "Card";
}

function coverFrom(content: CardsContent, inner: boolean): CoverValue {
  if (inner) {
    return {
      image: content.innerImage,
      anchor: content.innerAnchor,
      imageMd: content.innerImageMd,
      anchorMd: content.innerAnchorMd,
      imageSm: content.innerImageSm,
      anchorSm: content.innerAnchorSm,
      mdOn: Boolean(content.innerImageMd || content.innerAnchorMd),
      smOn: Boolean(content.innerImageSm || content.innerAnchorSm),
      background: content.innerBackground,
      overlay: content.innerOverlay,
    };
  }
  return {
    image: content.image,
    anchor: content.anchor,
    imageMd: content.imageMd,
    anchorMd: content.anchorMd,
    imageSm: content.imageSm,
    anchorSm: content.anchorSm,
    mdOn: Boolean(content.imageMd || content.anchorMd),
    smOn: Boolean(content.imageSm || content.anchorSm),
    background: content.background,
    overlay: content.overlay,
  };
}

function ColorFields({ id, label, color, hex, link, align, alignLabel, alignHelp, onColor, onHex, onLink, onAlign }: {
  id: string;
  label: string;
  color: ThemeColor;
  hex: string;
  link: "theme" | "dark" | "light";
  align: Align;
  alignLabel?: string;
  alignHelp?: string;
  onColor: (color: ThemeColor) => void;
  onHex: (hex: string) => void;
  onLink: (link: "theme" | "dark" | "light") => void;
  onAlign: (align: Align) => void;
}) {
  return (
    <>
      <label htmlFor={`${id}-text-color`}>
        {label} text color
        <Tip label={`${label} text color`} text="Headings set to Auto use this color. A color already on the words stays." />
      </label>
      <select id={`${id}-text-color`} value={color} onChange={(event) => onColor(event.target.value as ThemeColor)}>
        {THEME_COLORS.map((item) => <option key={item} value={item}>{item === "auto" ? "Theme defaults" : colorLabel(item)}</option>)}
      </select>
      {color === "custom" ? (
        <div className="color-custom">
          <label htmlFor={`${id}-text-hex`}>Color code</label>
          <input type="color" aria-label={`${label} custom color`} value={/^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#ffffff"} onChange={(event) => onHex(event.target.value)} />
          <input id={`${id}-text-hex`} value={hex} placeholder="#ffffff" onChange={(event) => onHex(event.target.value.slice(0, 7))} />
        </div>
      ) : null}
      <label htmlFor={`${id}-link-color`}>
        {label} link colors
        <Tip label={`${label} link colors`} text="Theme defaults follow the theme." />
      </label>
      <select id={`${id}-link-color`} value={link} onChange={(event) => onLink(event.target.value as "theme" | "dark" | "light")}>
        <option value="theme">Theme defaults</option>
        <option value="dark">On dark background</option>
        <option value="light">On light background</option>
      </select>
      <label htmlFor={`${id}-text-align`}>
        {alignLabel || "Text alignment"}
        <Tip label={alignLabel || "Text alignment"} text={alignHelp || "A heading set to Auto follows this."} />
      </label>
      <select id={`${id}-text-align`} value={align} onChange={(event) => onAlign(event.target.value as Align)}>
        {ALIGNS.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
      </select>
    </>
  );
}

function CardDialog({ card, look, update, library, folders, canDelete, swatches, defaultFontSize, themeVars, pages, onFiles, onFolders }: {
  card: CardPiece;
  look: CardLook;
  update: (card: CardPiece) => void;
  library: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  themeVars: Record<string, string>;
  pages: Array<{ id: string; title: string; address: string; status: string }>;
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
}) {
  return (
    <div className="image-edit">
      <label htmlFor="card-name">Name<Tip label="Name" text="The name in the card list. It does not print on the page." /></label>
      <input id="card-name" value={card.name} onChange={(event) => update({ ...card, name: event.target.value.slice(0, 80) })} />
      <FilePicker files={library} folders={folders} value={card.image} canDelete={canDelete} onChange={(image) => update({ ...card, image })} onFiles={onFiles} onFolders={onFolders} />
      <PictureFields id="card-picture" value={card.picture} onChange={(picture) => update({ ...card, picture })} />
      <Repeater id="card-headings" title="Headings" help="Edit sets the words, size, color, and alignment for that heading." addLabel="Add" items={card.headings} blank={blankCardHeading()} label={(item) => item.text || "Heading"} onChange={(headings) => update({ ...card, headings })} editor={(item, change) => <HeadingFields heading={item} onChange={change} />} />
      <RichTextEditor name="cardTextBody" defaultValue={card.text} files={library} folders={folders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={(text) => update({ ...card, text })} contentClass={`${contentStyleClass(card.textStyle)} sw-align-${look.textAlign}`} themeVars={themeVars} contentColor={contentTextColor(look)} editorDark={contentCanvasDark(look)} />
      <div className="content-style">
        <label htmlFor="card-text-style">Content style<Tip label="Content style" text="Large is the lead style. Small is the smaller style." /></label>
        <select id="card-text-style" value={card.textStyle} onChange={(event) => update({ ...card, textStyle: contentStyle(event.target.value) })}>
          {CONTENT_STYLES.map((style) => <option key={style} value={style}>{CONTENT_STYLE_LABELS[style]}</option>)}
        </select>
      </div>
      <Repeater id="card-buttons" title="Buttons" help="Edit sets the words, link, and style for that button." addLabel="Add" items={card.buttons} blank={blankButton()} label={(item) => item.text || "Button"} onChange={(buttons) => update({ ...card, buttons })} editor={(item, change) => <ButtonFields button={item} pages={pages} onChange={change} />} />
    </div>
  );
}

export function CardsModuleEditor({ content, layouts, files, folders, canDelete, swatches, defaultFontSize, themeVars, pages, showReset = true, showOptions = true, onTab }: {
  content: CardsContent;
  layouts: ModuleLayouts;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  themeVars: Record<string, string>;
  pages: Array<{ id: string; title: string; address: string; status: string }>;
  showReset?: boolean;
  showOptions?: boolean;
  onTab?: (tab: "content" | "layout" | "style") => void;
}) {
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  useEffect(() => { onTab?.(tab); }, [onTab, tab]);
  const [draft, setDraft] = useState(showOptions ? { ...content, moduleId: "" } : content);
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [textEpoch, setTextEpoch] = useState(0);
  const [resetPulse, setResetPulse] = useState(0);
  const [cardIndex, setCardIndex] = useState<number | null>(null);
  const cardsGroup = useGroupOpen("cards-list");
  const payload = JSON.stringify(draft);
  const boxAlign = draft.textBoxAlign === "auto" ? draft.textAlign : draft.textBoxAlign;
  function patch(partial: Partial<CardsContent>) {
    setDraft((current) => ({ ...current, ...partial }));
  }
  function patchLook(partial: Partial<CardLook>) {
    setDraft((current) => ({ ...current, cardStyle: { ...current.cardStyle, ...partial } }));
  }
  function applyCover(cover: CoverValue, inner: boolean) {
    setDraft((current) => inner ? {
      ...current,
      innerImage: cover.image,
      innerAnchor: cover.anchor,
      innerImageMd: cover.mdOn ? cover.imageMd : "",
      innerAnchorMd: cover.mdOn ? cover.anchorMd : "",
      innerImageSm: cover.smOn ? cover.imageSm : "",
      innerAnchorSm: cover.smOn ? cover.anchorSm : "",
      innerBackground: cover.background,
      innerOverlay: cover.overlay,
    } : {
      ...current,
      image: cover.image,
      anchor: cover.anchor,
      imageMd: cover.mdOn ? cover.imageMd : "",
      anchorMd: cover.mdOn ? cover.anchorMd : "",
      imageSm: cover.smOn ? cover.imageSm : "",
      anchorSm: cover.smOn ? cover.anchorSm : "",
      background: cover.background,
      overlay: cover.overlay,
    });
  }
  function resetFields() {
    setDraft(cardsContent({}));
    setCardIndex(null);
    setTextEpoch((value) => value + 1);
    setResetPulse((value) => value + 1);
  }
  function writeCards(cards: CardPiece[]) {
    setDraft((current) => ({ ...current, cards: cards.slice(0, 24) }));
  }
  const openCard = cardIndex !== null ? draft.cards[cardIndex] : null;
  useEffect(() => {
    document.querySelector<HTMLInputElement>('input[name="cardsJson"]')?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [payload, resetPulse]);
  return (
    <div className="hero-editor module-shell">
      {showOptions ? <Group id="cards-options" title="Module options" startClosed help="Reset puts every setting back. Hiding the module keeps what you saved.">
        <SwitchRow label="Enabled" help="Off hides this module and keeps what you saved." checked={draft.enabled} onChange={(enabled) => patch({ enabled })} />
        <label htmlFor="cards-module-class">Custom classes<Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." /></label>
        <input id="cards-module-class" value={draft.moduleClass} onChange={(event) => patch({ moduleClass: event.target.value })} />
        {showReset ? <ResetModule onReset={resetFields} /> : null}
      </Group> : null}
      <div className="module-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
        <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
        <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
      </div>
      <div className="module-body" hidden={tab !== "content"}>
        {openCard && cardIndex !== null ? (
          <>
            <p className="editor-crumb">
              <button type="button" onClick={() => setCardIndex(null)}>Cards</button>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{cardLabel(openCard)}</span>
            </p>
            <CardDialog key={cardIndex} card={openCard} look={draft.cardStyle} update={(card) => setDraft((current) => ({ ...current, cards: current.cards.map((item, index) => index === cardIndex ? card : item) }))} library={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} themeVars={themeVars} pages={pages} onFiles={setLibrary} onFolders={setLibraryFolders} />
          </>
        ) : (
          <>
            <Repeater title="Headings" help="Edit sets the words, size, color, and alignment for that heading." addLabel="Add" items={draft.headings} blank={blankHeading()} label={(item) => item.text || "Heading"} onChange={(headings) => patch({ headings })} editor={(item, update) => <HeadingFields heading={item} onChange={update} />} />
            <Group id="cards-intro" title="Text">
              <RichTextEditor key={textEpoch} name="cardsIntro" defaultValue={draft.text} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={(text) => patch({ text })} contentClass={`${contentStyleClass(draft.textStyle)} sw-align-${boxAlign}`} themeVars={themeVars} contentColor={contentTextColor(draft)} editorDark={contentCanvasDark(draft)} />
              <TextAlignRow id="cards-intro-align" value={draft.textBoxAlign} onChange={(textBoxAlign) => patch({ textBoxAlign })} help="Auto follows the Style tab. A picture in the text keeps its own alignment." />
              <div className="content-style">
                <label htmlFor="cards-intro-style">Content style<Tip label="Content style" text="Large is the lead style. Small is the smaller style." /></label>
                <select id="cards-intro-style" value={draft.textStyle} onChange={(event) => patch({ textStyle: contentStyle(event.target.value) })}>
                  {CONTENT_STYLES.map((style) => <option key={style} value={style}>{CONTENT_STYLE_LABELS[style]}</option>)}
                </select>
              </div>
            </Group>
            <section className="module-group repeater is-main">
              <div className="group-head">
                <button type="button" className="group-toggle" aria-expanded={cardsGroup.open} onClick={cardsGroup.toggle}>
                  <span className="group-caret" aria-hidden="true" />
                  Cards
                </button>
                <span className="file-help is-up">
                  <button type="button" className="file-help-button" aria-label="Cards help">?</button>
                  <span className="file-help-tip" role="tooltip">Each card has its own picture, headings, text, and buttons. Edit opens the card here. An empty card does not print.</span>
                </span>
                <button type="button" className="repeater-add" onClick={() => {
                  if (draft.cards.length >= 24) return;
                  const next = [...draft.cards, blankCard()];
                  writeCards(next);
                  setCardIndex(next.length - 1);
                  if (!cardsGroup.open) cardsGroup.toggle();
                }}>Add</button>
              </div>
              {cardsGroup.open ? (
                <div className="group-body">
                  {draft.cards.length ? (
                    <ul className="repeater-list">
                      {draft.cards.map((card, index) => (
                        <li key={index} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                          event.preventDefault();
                          const from = Number(event.dataTransfer.getData("text/plain"));
                          if (!Number.isInteger(from) || from === index || from < 0 || from >= draft.cards.length) return;
                          const copy = draft.cards.slice();
                          const [item] = copy.splice(from, 1);
                          copy.splice(index, 0, item);
                          writeCards(copy);
                        }}>
                          <span className="repeater-grip" aria-hidden="true" />
                          <span className="repeater-label">{cardLabel(card)}</span>
                          <button type="button" className="repeater-icon" aria-label={`Edit ${cardLabel(card)}`} onClick={() => setCardIndex(index)}>Edit</button>
                          <button type="button" className="repeater-icon" aria-label={`Duplicate ${cardLabel(card)}`} onClick={() => {
                            const copy = draft.cards.slice();
                            copy.splice(index + 1, 0, structuredClone(card));
                            writeCards(copy);
                          }}>Duplicate</button>
                          <button type="button" className="repeater-icon" aria-label={`Remove ${cardLabel(card)}`} onClick={() => writeCards(draft.cards.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="editor-note">None yet.</p>}
                </div>
              ) : null}
            </section>
            <Repeater id="cards-footer" title="Buttons" help="Edit sets the words, link, and style for that button." addLabel="Add" items={draft.buttons} blank={blankButton()} label={(item) => item.text || "Button"} onChange={(buttons) => patch({ buttons })} editor={(item, update) => <ButtonFields button={item} pages={pages} onChange={update} />} />
          </>
        )}
      </div>
      <div className="module-body" hidden={tab !== "layout"}>
        <div className="layout-choice">
          <label htmlFor="cards-display">Display<Tip label="Display" text="Cards puts each card in a row. Section places the picture beside the writing." /></label>
          <select id="cards-display" value={draft.display} onChange={(event) => patch({ display: event.target.value === "section" ? "section" : "cards" })}>
            <option value="cards">Cards</option>
            <option value="section">Section</option>
          </select>
        </div>
        {layouts.layouts.length ? (
          <div className="layout-choice">
            <label htmlFor="cards-layout">Theme layout<Tip label="Theme layout" text="Default places the headings and text above the cards." /></label>
            <select id="cards-layout" value={moduleLayout(layouts, draft.layout)} onChange={(event) => patch({ layout: event.target.value })}>
              {layouts.layouts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
        ) : null}
        <Group id="cards-outer" title="Module outer" help="The width, and the space around the module.">
          <BoxFields title="Module outer" value={draft.outer} onChange={(outer) => patch({ outer })} />
        </Group>
        <Group id="cards-inner" title="Module inner" help="The width, and the space inside the outer box.">
          <BoxFields title="Module inner" value={draft.inner} onChange={(inner) => patch({ inner })} />
        </Group>
        <Group id="cards-height" title="Module height" help="How tall the module is. Default follows the content. Full Screen fills the window.">
          <HeightFields title="XL Module Height" note="Large screens" value={draft.height} onChange={(height) => patch({ height })} compact />
          <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={draft.heightDesktop.on} onChange={(checked) => patch({ heightDesktop: { ...draft.heightDesktop, on: checked } })} />
          {draft.heightDesktop.on ? <HeightFields title="Desktop height" value={draft.heightDesktop} onChange={(heightDesktop) => patch({ heightDesktop: { ...heightDesktop, on: true } })} compact /> : null}
          <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={draft.heightTablet.on} onChange={(checked) => patch({ heightTablet: { ...draft.heightTablet, on: checked } })} />
          {draft.heightTablet.on ? <HeightFields title="Tablet height" value={draft.heightTablet} onChange={(heightTablet) => patch({ heightTablet: { ...heightTablet, on: true } })} compact /> : null}
          <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={draft.heightMobile.on} onChange={(checked) => patch({ heightMobile: { ...draft.heightMobile, on: checked } })} />
          {draft.heightMobile.on ? <HeightFields title="Mobile height" value={draft.heightMobile} onChange={(heightMobile) => patch({ heightMobile: { ...heightMobile, on: true } })} compact /> : null}
        </Group>
        {draft.display === "section" ? (
          <Group id="cards-side" title="Section" help="Where the picture sits beside the writing.">
            <label htmlFor="cards-side-choice">Image side<Tip label="Image side" text="Alternating starts on the left. On a phone the picture sits above the writing." /></label>
            <select id="cards-side-choice" value={draft.imageSide} onChange={(event) => patch({ imageSide: event.target.value === "right" || event.target.value === "alternate" ? event.target.value : "left" })}>
              <option value="left">Left</option>
              <option value="right">Right</option>
              <option value="alternate">Alternate</option>
            </select>
          </Group>
        ) : null}
        <Group id="cards-flow" title={draft.display === "section" ? "Buttons" : "Cards"} help={draft.display === "section" ? "How the buttons on a card sit." : "How many fit is set per screen size below."}>
          <label htmlFor="cards-buttons">Buttons<Tip label="Buttons" text="Inline places the buttons beside each other. Stack puts each button on its own line. Inline is the start." /></label>
          <select id="cards-buttons" value={draft.buttonFlow} onChange={(event) => patch({ buttonFlow: event.target.value === "stack" ? "stack" : "inline" })}>
            <option value="inline">Inline</option>
            <option value="stack">Stack</option>
          </select>
          {draft.display === "section" ? null : (
          <>
          <label htmlFor="cards-xl">Cards per row, XL<Tip label="Cards per row, XL" text="1200 pixels and up. 3 is the start." /></label>
              <select id="cards-xl" value={draft.perRowXl} onChange={(event) => patch({ perRowXl: event.target.value as RowCount })}>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="cards-lg">Cards per row, LG<Tip label="Cards per row, LG" text="992 to 1199 pixels. Same as XL is the start." /></label>
              <select id="cards-lg" value={draft.perRowLg} onChange={(event) => patch({ perRowLg: event.target.value as RowChoice })}>
                <option value="same">Same as XL</option>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="cards-md">Cards per row, MD<Tip label="Cards per row, MD" text="768 to 991 pixels. Same as LG is the start." /></label>
              <select id="cards-md" value={draft.perRowMd} onChange={(event) => patch({ perRowMd: event.target.value as RowChoice })}>
                <option value="same">Same as LG</option>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
              <label htmlFor="cards-sm">Cards per row, SM<Tip label="Cards per row, SM" text="767 pixels and smaller, including the smallest screens. 1 is the start." /></label>
              <select id="cards-sm" value={draft.perRowSm} onChange={(event) => patch({ perRowSm: event.target.value as RowCount })}>
                {COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
          </>
          )}
        </Group>
        {draft.display === "section" ? null : (
        <>
        <Group id="cards-space" title="Card spacing" help="The space between cards, plus the padding and the margin above and below.">
          <label htmlFor="cards-gutter">Gutter<Tip label="Gutter" text="The space between cards, in pixels. 24 is the start. 0 puts them against each other." /></label>
          <input id="cards-gutter" inputMode="numeric" value={draft.gutter} onChange={(event) => patch({ gutter: event.target.value.replace(/\D/g, "").slice(0, 3) })} />
          <BoxSpaceFields name="Card" value={draft.cardStyle.boxSpace} onChange={(boxSpace) => patchLook({ boxSpace })} />
        </Group>
        <Group id="cards-slider" title="Slider" help="Slides the row when there are more cards than fit.">
            <SwitchRow label="Use as slider" help="On slides the extra cards. Off lets them wrap onto the next line. This starts off." checked={draft.slider} onChange={(slider) => patch({ slider })} />
            <SwitchRow label="Arrows" help="Previous and next. This starts on." checked={draft.arrows} onChange={(arrows) => patch({ arrows })} />
            <label htmlFor="cards-arrow">Arrow picture<Tip label="Arrow picture" text="A picture for both arrows. The previous arrow is the mirror. Leave this empty for the chevron." /></label>
            <FilePicker files={library} folders={libraryFolders} value={draft.arrowImage} canDelete={canDelete} onChange={(arrowImage) => patch({ arrowImage })} onFiles={setLibrary} onFolders={setLibraryFolders} />
            <SwitchRow label="Dots" help="One dot for each card. This starts on." checked={draft.dots} onChange={(dots) => patch({ dots })} />
            <PaintFields label="Active dot" fieldLabel="Active dot" help="The color of the dot for the card in view. Primary is the start." value={draft.dotColor} onChange={(dotColor: HeroPaint) => patch({ dotColor })} />
            <PaintFields label="Idle dot" fieldLabel="Idle dot" help="The color of the other dots. Dark is the start." value={draft.dotIdle} onChange={(dotIdle: HeroPaint) => patch({ dotIdle })} />
            <SwitchRow label="Autoplay" help="Moves the row on its own. This starts off. A request for less motion stops it." checked={draft.autoplay} onChange={(autoplay) => patch({ autoplay })} />
            <label htmlFor="cards-seconds">Seconds<Tip label="Seconds" text="The pause between moves, in seconds. 5 is the start. The marquee and the bounce use this too." /></label>
            <input id="cards-seconds" inputMode="numeric" value={draft.autoplaySeconds} onChange={(event) => patch({ autoplaySeconds: event.target.value.replace(/\D/g, "").slice(0, 2) })} />
            <SwitchRow label="Continuous marquee" help="With autoplay on, the row keeps moving and the arrows and dots hide." checked={draft.marquee} onChange={(marquee) => patch({ marquee })} />
            <SwitchRow label="Bounce" help="With autoplay off, the row nudges so it is clear more cards are there." checked={draft.bounce} onChange={(bounce) => patch({ bounce })} />
          </Group>
        </>
        )}
      </div>
      <div className="module-body" hidden={tab !== "style"}>
        <Group id="cards-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
          <CoverFields name="Module outer" id="cards-background" value={coverFrom(draft, false)} onChange={(cover) => applyCover(cover, false)} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="cards-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
            <BorderFields name="Cards outer" edge={draft.outerBorder.edge} weight={draft.outerBorder.weight} color={draft.outerBorder.color} onEdge={(edge) => patch({ outerBorder: { ...draft.outerBorder, edge } })} onWeight={(weight) => patch({ outerBorder: { ...draft.outerBorder, weight } })} onColor={(color) => patch({ outerBorder: { ...draft.outerBorder, color } })} />
          </Group>
        </Group>
        <Group id="cards-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
          <CoverFields name="Module inner" id="cards-inner-background" value={coverFrom(draft, true)} onChange={(cover) => applyCover(cover, true)} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="cards-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Cards inner" weight={draft.innerBorder.weight} color={draft.innerBorder.color} onWeight={(weight) => patch({ innerBorder: { ...draft.innerBorder, weight } })} onColor={(color) => patch({ innerBorder: { ...draft.innerBorder, color } })} />
          </Group>
        </Group>
        <Group id="cards-intro-styles" title="Intro" help="These settings do not change the items below.">
          <ColorFields id="cards-intro-color" label="Intro" color={draft.textColor} hex={draft.textColorHex} link={draft.linkColor} align={draft.textAlign} onColor={(textColor) => patch({ textColor })} onHex={(textColorHex) => patch({ textColorHex })} onLink={(linkColor) => patch({ linkColor })} onAlign={(textAlign) => patch({ textAlign })} />
        </Group>
        <Group id="cards-shared" title="Cards" help="Every card uses these settings.">
          <PaintFields label="Card background" fieldLabel="Background color" help="A theme color, or your own. None leaves the card clear." value={draft.cardStyle.columnBackground} onChange={(columnBackground) => patchLook({ columnBackground })} />
          <label htmlFor="cards-shared-blur">Blur<Tip label="Blur" text="Frosts what shows through a card. None is the start." /></label>
          <select id="cards-shared-blur" value={draft.cardStyle.columnBlur} onChange={(event) => patchLook({ columnBlur: event.target.value as ColumnBlur })}>
            {COLUMN_BLURS.map((blur) => <option key={blur} value={blur}>{blur[0].toUpperCase() + blur.slice(1)}</option>)}
          </select>
          <BorderFields name="Card" weight={draft.cardStyle.boxBorder.weight} color={draft.cardStyle.boxBorder.color} onWeight={(weight) => patchLook({ boxBorder: { ...draft.cardStyle.boxBorder, weight } })} onColor={(color) => patchLook({ boxBorder: { ...draft.cardStyle.boxBorder, color } })} />
          <ColorFields id="cards-shared-color" label="Card" color={draft.cardStyle.textColor} hex={draft.cardStyle.textColorHex} link={draft.cardStyle.linkColor} align={draft.cardStyle.textAlign} alignLabel="Text alignment, LG/XL" alignHelp="A heading set to Auto follows this. Left is the start." onColor={(textColor) => patchLook({ textColor })} onHex={(textColorHex) => patchLook({ textColorHex })} onLink={(linkColor) => patchLook({ linkColor })} onAlign={(textAlign) => patchLook({ textAlign })} />
          <SwitchRow label="Override text alignment (MD)" help="A different alignment on a medium screen. Off keeps the larger alignment." checked={Boolean(draft.cardStyle.textAlignMd)} onChange={(checked) => patchLook({ textAlignMd: checked ? draft.cardStyle.textAlign : "" })} />
          {draft.cardStyle.textAlignMd ? (
            <select aria-label="MD alignment" value={draft.cardStyle.textAlignMd} onChange={(event) => patchLook({ textAlignMd: event.target.value as Align })}>
              {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
          ) : null}
          <SwitchRow label="Override text alignment (SM)" help="A different alignment on a small screen, including the smallest. Off keeps the larger alignment." checked={Boolean(draft.cardStyle.textAlignSm)} onChange={(checked) => patchLook({ textAlignSm: checked ? draft.cardStyle.textAlign : "" })} />
          {draft.cardStyle.textAlignSm ? (
            <select aria-label="SM alignment" value={draft.cardStyle.textAlignSm} onChange={(event) => patchLook({ textAlignSm: event.target.value as Align })}>
              {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
          ) : null}
        </Group>
        <Group id="cards-footer-style" title="Footer">
          <label htmlFor="cards-footer-align">Button alignment, LG/XL<Tip label="Button alignment, LG/XL" text="Left is the start." /></label>
          <select id="cards-footer-align" value={draft.footerAlign} onChange={(event) => patch({ footerAlign: event.target.value as Align })}>
            {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
          </select>
          <SwitchRow label="Override text alignment (MD)" help="A different alignment on a medium screen. Off keeps the larger alignment." checked={Boolean(draft.footerAlignMd)} onChange={(checked) => patch({ footerAlignMd: checked ? draft.footerAlign : "" })} />
          {draft.footerAlignMd ? (
            <select aria-label="Footer MD alignment" value={draft.footerAlignMd} onChange={(event) => patch({ footerAlignMd: event.target.value as Align })}>
              {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
          ) : null}
          <SwitchRow label="Override text alignment (SM)" help="A different alignment on a small screen, including the smallest. Off keeps the larger alignment." checked={Boolean(draft.footerAlignSm)} onChange={(checked) => patch({ footerAlignSm: checked ? draft.footerAlign : "" })} />
          {draft.footerAlignSm ? (
            <select aria-label="Footer SM alignment" value={draft.footerAlignSm} onChange={(event) => patch({ footerAlignSm: event.target.value as Align })}>
              {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
            </select>
          ) : null}
        </Group>
      </div>
      <input name="cardsJson" type="hidden" value={payload} />
    </div>
  );
}
