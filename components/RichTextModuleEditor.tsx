"use client";

import { useEffect, useState } from "react";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { TextAlignRow } from "@/components/TextAlignRow";
import {
  BorderFields,
  BoxFields,
  CoverFields,
  Group,
  HeadingFields,
  HeightFields,
  Repeater,
  ResetModule,
  SwitchRow,
  Tip,
  keepScroll,
  type CoverValue,
} from "@/components/HeroEditor";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import { CONTENT_STYLE_LABELS, CONTENT_STYLES, contentStyle, contentStyleClass } from "@/lib/content-style";
import {
  ALIGNS,
  THEME_COLORS,
  blankHeading,
  colorLabel,
  contentCanvasDark,
  contentTextColor,
  type Align,
  type HeadingAlign,
  type HeightOverride,
  type HeightSetting,
  type HeroHeading,
  type LineBorder,
  type ModuleFrame,
  type OuterBorder,
} from "@/lib/hero";
import { moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import { blankRichText, type RichTextContent } from "@/lib/rich-text";

function coverFrom(content: RichTextContent, inner: boolean): CoverValue {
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

export function RichTextModuleEditor({
  content,
  layouts,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize,
  themeVars,
  showReset = true,
  showOptions = true,
  onTab,
  mode = "text",
}: {
  content: RichTextContent & { display?: string; showImage?: boolean; showName?: boolean; showBio?: boolean; linkName?: boolean; showDate?: boolean; showFavorite?: boolean; showTags?: boolean; introduction?: string; prepTime?: string; cookTime?: string; servings?: string; servingSize?: string; ingredients?: Array<{ amount: string; unit: string; item: string }>; instructions?: string; notes?: string; calories?: string; carbs?: string; fiber?: string; sugar?: string; fat?: string; protein?: string; photo?: string };
  layouts: ModuleLayouts;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  themeVars: Record<string, string>;
  showReset?: boolean;
  showOptions?: boolean;
  onTab?: (tab: "content" | "layout" | "style") => void;
  mode?: "text" | "author" | "headlines" | "recipe" | "five-star";
}) {
  const [tab, setTab] = useState<"content" | "layout" | "style">("content");
  useEffect(() => { onTab?.(tab); }, [onTab, tab]);
  const [headings, setHeadings] = useState<HeroHeading[]>(content.headings);
  const [text, setText] = useState(content.text);
  const [textStyle, setTextStyle] = useState(content.textStyle);
  const [textColor, setTextColor] = useState(content.textColor);
  const [textColorHex, setTextColorHex] = useState(content.textColorHex);
  const [linkColor, setLinkColor] = useState(content.linkColor);
  const [textAlign, setTextAlign] = useState<Align>(content.textAlign);
  const [textBoxAlign, setTextBoxAlign] = useState<HeadingAlign>(content.textBoxAlign);
  const [enabled, setEnabled] = useState(content.enabled);
  const [moduleId, setModuleId] = useState(showOptions ? "" : content.moduleId);
  const [moduleClass, setModuleClass] = useState(content.moduleClass);
  const [layout, setLayout] = useState(moduleLayout(layouts, content.layout));
  const [outerCover, setOuterCover] = useState<CoverValue>(coverFrom(content, false));
  const [innerCover, setInnerCover] = useState<CoverValue>(coverFrom(content, true));
  const [outerBorder, setOuterBorder] = useState<OuterBorder>(content.outerBorder);
  const [innerBorder, setInnerBorder] = useState<LineBorder>(content.innerBorder);
  const [outer, setOuter] = useState<ModuleFrame>(content.outer);
  const [inner, setInner] = useState<ModuleFrame>(content.inner);
  const [height, setHeight] = useState<HeightSetting>(content.height);
  const [heightDesktop, setHeightDesktop] = useState<HeightOverride>(content.heightDesktop);
  const [heightTablet, setHeightTablet] = useState<HeightOverride>(content.heightTablet);
  const [heightMobile, setHeightMobile] = useState<HeightOverride>(content.heightMobile);
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [showImage, setShowImage] = useState(content.showImage !== false);
  const [showName, setShowName] = useState(content.showName !== false);
  const [showBio, setShowBio] = useState(content.showBio !== false);
  const [linkName, setLinkName] = useState(content.linkName !== false);
  const [showDate, setShowDate] = useState(content.showDate === true);
  const [showFavorite, setShowFavorite] = useState(content.showFavorite !== false);
  const [showTags, setShowTags] = useState(content.showTags !== false);
  const [display, setDisplay] = useState(content.display || "total");
  const [photo, setPhoto] = useState(content.photo || "");
  const [introduction, setIntroduction] = useState(content.introduction || "");
  const [prepTime, setPrepTime] = useState(content.prepTime || "");
  const [cookTime, setCookTime] = useState(content.cookTime || "");
  const [servings, setServings] = useState(content.servings || "");
  const [servingSize, setServingSize] = useState(content.servingSize || "");
  const [ingredients, setIngredients] = useState(content.ingredients || []);
  const [instructions, setInstructions] = useState(content.instructions || "");
  const [notes, setNotes] = useState(content.notes || "");
  const [calories, setCalories] = useState(content.calories || "");
  const [carbs, setCarbs] = useState(content.carbs || "");
  const [fiber, setFiber] = useState(content.fiber || "");
  const [sugar, setSugar] = useState(content.sugar || "");
  const [fat, setFat] = useState(content.fat || "");
  const [protein, setProtein] = useState(content.protein || "");
  const [textEpoch, setTextEpoch] = useState(0);
  const [resetPulse, setResetPulse] = useState(0);
  const boxAlign = textBoxAlign === "auto" ? textAlign : textBoxAlign;
  const payload = JSON.stringify({
    enabled, moduleId, moduleClass, layout, textStyle, textColor, textColorHex, linkColor, textAlign, textBoxAlign, headings, text,
    image: outerCover.image, anchor: outerCover.anchor, imageMd: outerCover.mdOn ? outerCover.imageMd : "", anchorMd: outerCover.mdOn ? outerCover.anchorMd : "", imageSm: outerCover.smOn ? outerCover.imageSm : "", anchorSm: outerCover.smOn ? outerCover.anchorSm : "", background: outerCover.background, overlay: outerCover.overlay,
    innerImage: innerCover.image, innerAnchor: innerCover.anchor, innerImageMd: innerCover.mdOn ? innerCover.imageMd : "", innerAnchorMd: innerCover.mdOn ? innerCover.anchorMd : "", innerImageSm: innerCover.smOn ? innerCover.imageSm : "", innerAnchorSm: innerCover.smOn ? innerCover.anchorSm : "", innerBackground: innerCover.background, innerOverlay: innerCover.overlay,
    outerBorder, innerBorder, outer, inner, height, heightDesktop, heightTablet, heightMobile,
    ...(mode === "author" ? { showImage, showName, showBio, headings: [], text: "" } : {}),
    ...(mode === "headlines" ? { showImage, showName, linkName, showDate, showFavorite, showTags, text: "" } : {}),
    ...(mode === "recipe" ? { photo, introduction, prepTime, cookTime, servings, servingSize, ingredients, instructions, notes, calories, carbs, fiber, sugar, fat, protein, headings: [], text: "" } : {}),
    ...(mode === "five-star" ? { display } : {}),
  });

  function resetFields() {
    const next = blankRichText();
    setEnabled(next.enabled);
    setModuleId("");
    setModuleClass("");
    setLayout(moduleLayout(layouts, next.layout));
    setHeadings([]);
    setText("");
    setTextEpoch((value) => value + 1);
    setTextStyle(next.textStyle);
    setTextColor(next.textColor);
    setTextColorHex("");
    setLinkColor(next.linkColor);
    setTextAlign(next.textAlign);
    setTextBoxAlign(next.textBoxAlign);
    setOuterCover(coverFrom(next, false));
    setInnerCover(coverFrom(next, true));
    setOuterBorder(next.outerBorder);
    setInnerBorder(next.innerBorder);
    setOuter(next.outer);
    setInner(next.inner);
    setHeight(next.height);
    setHeightDesktop(next.heightDesktop);
    setHeightTablet(next.heightTablet);
    setHeightMobile(next.heightMobile);
    setShowImage(true);
    setShowName(true);
    setShowBio(true);
    setLinkName(true);
    setShowDate(false);
    setShowFavorite(true);
    setShowTags(true);
    setDisplay("total");
    setPhoto("");
    setIntroduction("");
    setPrepTime("");
    setCookTime("");
    setServings("");
    setServingSize("");
    setIngredients([]);
    setInstructions("");
    setNotes("");
    setCalories("");
    setCarbs("");
    setFiber("");
    setSugar("");
    setFat("");
    setProtein("");
    setResetPulse((value) => value + 1);
  }

  const jsonName = mode === "author" ? "authorJson" : mode === "headlines" ? "headlinesJson" : mode === "recipe" ? "recipeJson" : mode === "five-star" ? "fiveStarJson" : "richTextJson";

  useEffect(() => {
    document.querySelector<HTMLInputElement>(`input[name="${jsonName}"]`)?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [jsonName, payload, resetPulse]);

  return (
    <div className="hero-editor module-shell">
      {showOptions ? <Group id="rt-options" title="Module options" startClosed help="Reset puts every setting back. Hiding the module keeps what you saved.">
        <SwitchRow label="Enabled" help="Off hides this module and keeps what you saved." checked={enabled} onChange={setEnabled} />
        <label htmlFor="rt-module-class">
          Custom classes
          <Tip label="Custom classes" text="Style names, separated by spaces, for use in the site styles." />
        </label>
        <input id="rt-module-class" value={moduleClass} onChange={(event) => setModuleClass(event.target.value)} />
        {showReset ? <ResetModule onReset={resetFields} /> : null}
      </Group> : null}
      <div className="module-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => keepScroll(() => setTab("content"))}>Content</button>
        <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => keepScroll(() => setTab("layout"))}>Layout</button>
        <button type="button" role="tab" aria-selected={tab === "style"} onClick={() => keepScroll(() => setTab("style"))}>Style</button>
      </div>
      <div className="module-body" hidden={tab !== "content"}>
        {mode !== "author" && mode !== "recipe" ? <Repeater title="Headings" help="Edit sets the words, size, color, and alignment for that heading." addLabel="Add" items={headings} blank={blankHeading()} label={(item) => item.text || "Heading"} onChange={setHeadings} editor={(item, update) => <HeadingFields heading={item} onChange={update} />} /> : null}
        {mode === "recipe" ? (
          <>
            <Group id="recipe-photo" title="Image" help="The picture beside the title. It stays off the page when empty. A listing can use the same picture.">
              <FilePicker files={library} folders={libraryFolders} value={photo} canDelete={canDelete} onChange={setPhoto} onFiles={setLibrary} onFolders={setLibraryFolders} />
            </Group>
            <Group id="recipe-intro" title="Introduction" help="The short text under the title. It can include links and emphasis.">
              <RichTextEditor key={`intro-${textEpoch}`} name="recipeIntroduction" defaultValue={introduction} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setIntroduction} themeVars={themeVars} />
            </Group>
            <Group id="recipe-facts" title="Time and servings" help="Prep, cook, servings, and serving size. A blank field stays off the page.">
              <label htmlFor="recipe-prep">Prep time</label>
              <input id="recipe-prep" value={prepTime} onChange={(event) => setPrepTime(event.target.value)} />
              <label htmlFor="recipe-cook">Cook time</label>
              <input id="recipe-cook" value={cookTime} onChange={(event) => setCookTime(event.target.value)} />
              <label htmlFor="recipe-servings">Servings</label>
              <input id="recipe-servings" value={servings} onChange={(event) => setServings(event.target.value)} />
              <label htmlFor="recipe-serving-size">Serving size</label>
              <input id="recipe-serving-size" value={servingSize} onChange={(event) => setServingSize(event.target.value)} />
            </Group>
            <Repeater title="Ingredients" help="Each row is an amount, a unit, and the item. A row of words only is a line in the list." addLabel="Add" items={ingredients} blank={{ amount: "", unit: "", item: "" }} label={(item) => [item.amount, item.unit, item.item].filter(Boolean).join(" ") || "Ingredient"} onChange={setIngredients} editor={(item, update) => (
              <>
                <label htmlFor="ingredient-amount">Amount</label>
                <input id="ingredient-amount" value={item.amount} onChange={(event) => update({ ...item, amount: event.target.value })} />
                <label htmlFor="ingredient-unit">Unit</label>
                <input id="ingredient-unit" value={item.unit} onChange={(event) => update({ ...item, unit: event.target.value })} />
                <label htmlFor="ingredient-item">Item</label>
                <input id="ingredient-item" value={item.item} onChange={(event) => update({ ...item, item: event.target.value })} />
              </>
            )} />
            <Group id="recipe-instructions" title="Instructions" help="The method. Amounts in this text do not scale.">
              <RichTextEditor key={`steps-${textEpoch}`} name="recipeInstructions" defaultValue={instructions} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setInstructions} themeVars={themeVars} />
            </Group>
            <Group id="recipe-notes" title="Notes" help="Optional notes under the instructions.">
              <RichTextEditor key={`notes-${textEpoch}`} name="recipeNotes" defaultValue={notes} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setNotes} themeVars={themeVars} />
            </Group>
            <Group id="recipe-nutrition" title="Nutrition" help="Calories, carbs, fiber, sugar, fat, and protein. An empty field stays off the page.">
              <label htmlFor="recipe-calories">Calories</label>
              <input id="recipe-calories" value={calories} onChange={(event) => setCalories(event.target.value)} />
              <label htmlFor="recipe-carbs">Carbs</label>
              <input id="recipe-carbs" value={carbs} onChange={(event) => setCarbs(event.target.value)} />
              <label htmlFor="recipe-fiber">Fiber</label>
              <input id="recipe-fiber" value={fiber} onChange={(event) => setFiber(event.target.value)} />
              <label htmlFor="recipe-sugar">Sugar</label>
              <input id="recipe-sugar" value={sugar} onChange={(event) => setSugar(event.target.value)} />
              <label htmlFor="recipe-fat">Fat</label>
              <input id="recipe-fat" value={fat} onChange={(event) => setFat(event.target.value)} />
              <label htmlFor="recipe-protein">Protein</label>
              <input id="recipe-protein" value={protein} onChange={(event) => setProtein(event.target.value)} />
            </Group>
          </>
        ) : null}
        {mode === "author" ? (
          <Group id="author-pieces" title="Author" help="The picture, the name, and the bio come from the page author's account. The name is the public name when that person chooses it.">
            <SwitchRow label="Image" help="The round picture. Initials show when there is no picture." checked={showImage} onChange={setShowImage} />
            <SwitchRow label="Name" help="Prints as About and the author's name." checked={showName} onChange={setShowName} />
            <SwitchRow label="Bio" help="The bio from the account, with its links." checked={showBio} onChange={setShowBio} />
          </Group>
        ) : null}
        {mode === "headlines" ? (
          <>
            <Group id="headlines-author" title="Page author" help="The picture and the name come from the page author. The date is the published date.">
              <SwitchRow label="Image" help="A small round picture. Initials show when there is no picture." checked={showImage} onChange={setShowImage} />
              <SwitchRow label="Name" help="The public name when that account has one." checked={showName} onChange={setShowName} />
              <SwitchRow label="Link the name" help="On, the name opens that author's pages. Off, the name is text." checked={linkName} onChange={setLinkName} />
              <SwitchRow label="Date and time" help="The published date and time, on the same line as the name. A draft has no date." checked={showDate} onChange={setShowDate} />
            </Group>
            <Group id="headlines-meta" title="Favorites and tags" help="The heart saves this page. The pills are the tags from the page Summary.">
              <SwitchRow label="Favorite" help="Shows when Favorites is on and the visitor is signed in." checked={showFavorite} onChange={setShowFavorite} />
              <SwitchRow label="Tags" help="Each pill opens search for that tag. The colors follow the theme." checked={showTags} onChange={setShowTags} />
            </Group>
          </>
        ) : null}
        {mode === "five-star" ? (
          <Group id="five-star-display" title="Display" help="Stars prints the stars. Total prints the average and the count. Comments print when 5 Star is set to Collect and display.">
            <label htmlFor="five-star-display-choice">
              Display
              <Tip label="Display" text="Chooses which pieces of the page rating this module prints." />
            </label>
            <select id="five-star-display-choice" value={display} onChange={(event) => setDisplay(event.target.value)}>
              <option value="stars">Stars</option>
              <option value="total">Total</option>
              <option value="comments">Total and comments</option>
              <option value="people">Total, comments, and each rating</option>
            </select>
          </Group>
        ) : null}
        {mode === "text" || mode === "five-star" ? <Group id="rt-text" title="Text">
          <RichTextEditor key={textEpoch} name="richTextBody" defaultValue={text} files={library} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setText} contentClass={`${contentStyleClass(textStyle)} sw-align-${boxAlign}`} themeVars={themeVars} contentColor={contentTextColor({ textColor, textColorHex })} editorDark={contentCanvasDark({ textColor, textColorHex })} />
          <TextAlignRow id="rt-text-align-box" value={textBoxAlign} onChange={setTextBoxAlign} help="Auto follows the Style tab. A picture in the text keeps its own alignment." />
          <div className="content-style">
            <label htmlFor="rt-text-style">
              Content style
              <Tip label="Content style" text="Large is the lead style. Small is the smaller style." />
            </label>
            <select id="rt-text-style" value={textStyle} onChange={(event) => setTextStyle(contentStyle(event.target.value))}>
              {CONTENT_STYLES.map((style) => <option key={style} value={style}>{CONTENT_STYLE_LABELS[style]}</option>)}
            </select>
          </div>
        </Group> : null}
      </div>
      <div className="module-body" hidden={tab !== "layout"}>
        {layouts.layouts.length ? (
          <div className="layout-choice">
            <label htmlFor="rt-layout">
              Layout
              <Tip label="Layout" text="This module has one layout." />
            </label>
            <select id="rt-layout" value={layout} onChange={(event) => setLayout(event.target.value)}>
              {layouts.layouts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
        ) : null}
        <Group id="rt-module-outer" title="Module outer" help="The width, and the space around the module.">
          <BoxFields title="Module outer" value={outer} onChange={setOuter} />
        </Group>
        <Group id="rt-module-inner" title="Module inner" help="The width, and the space inside the outer box.">
          <BoxFields title="Module inner" value={inner} onChange={setInner} />
        </Group>
        <Group id="rt-module-height" title="Module height" help="How tall the module is. Default follows the content. Full Screen fills the window.">
          <HeightFields title="XL Module Height" note="Large screens" value={height} onChange={setHeight} compact />
          <SwitchRow label="Override Desktop Height" help="A height for a laptop-sized screen. Off uses the main height." checked={heightDesktop.on} onChange={(checked) => setHeightDesktop({ ...heightDesktop, on: checked })} />
          {heightDesktop.on ? <HeightFields title="Desktop height" value={heightDesktop} onChange={(next) => setHeightDesktop({ ...next, on: true })} compact /> : null}
          <SwitchRow label="Override Tablet Height" help="A height for a tablet. Off uses the main height." checked={heightTablet.on} onChange={(checked) => setHeightTablet({ ...heightTablet, on: checked })} />
          {heightTablet.on ? <HeightFields title="Tablet height" value={heightTablet} onChange={(next) => setHeightTablet({ ...next, on: true })} compact /> : null}
          <SwitchRow label="Override Mobile Height" help="A height for a phone. Off uses the main height." checked={heightMobile.on} onChange={(checked) => setHeightMobile({ ...heightMobile, on: checked })} />
          {heightMobile.on ? <HeightFields title="Mobile height" value={heightMobile} onChange={(next) => setHeightMobile({ ...next, on: true })} compact /> : null}
        </Group>
      </div>
      <div className="module-body" hidden={tab !== "style"}>
        <Group id="rt-style-outer" title="Module outer" help="Color, picture, and line for the outer box. Spacing is on the Layout tab.">
          <CoverFields name="Module outer" id="rt-background" value={outerCover} onChange={setOuterCover} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="rt-style-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
            <BorderFields name="Rich text outer" edge={outerBorder.edge} weight={outerBorder.weight} color={outerBorder.color} onEdge={(edge) => setOuterBorder({ ...outerBorder, edge })} onWeight={(weight) => setOuterBorder({ ...outerBorder, weight })} onColor={(color) => setOuterBorder({ ...outerBorder, color })} />
          </Group>
        </Group>
        <Group id="rt-style-inner" title="Module inner" help="Color, picture, and line for the inner box. Spacing is on the Layout tab.">
          <CoverFields name="Module inner" id="rt-inner-background" value={innerCover} onChange={setInnerCover} library={library} folders={libraryFolders} canDelete={canDelete} onFiles={setLibrary} onFolders={setLibraryFolders} />
          <Group id="rt-style-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
            <BorderFields name="Rich text inner" weight={innerBorder.weight} color={innerBorder.color} onWeight={(weight) => setInnerBorder({ ...innerBorder, weight })} onColor={(color) => setInnerBorder({ ...innerBorder, color })} />
          </Group>
        </Group>
        <Group id="rt-content-styles" title="Content styles">
          <label htmlFor="rt-text-color">
            Content area text color
            <Tip label="Content area text color" text="Headings set to Auto use this color. A color already on the words stays." />
          </label>
          <select id="rt-text-color" value={textColor} onChange={(event) => setTextColor(event.target.value as typeof textColor)}>
            {THEME_COLORS.map((color) => <option key={color} value={color}>{color === "auto" ? "Theme defaults" : colorLabel(color)}</option>)}
          </select>
          {textColor === "custom" ? (
            <div className="color-custom">
              <label htmlFor="rt-text-color-hex">Color code</label>
              <input type="color" aria-label="Content area custom color" value={/^#[0-9a-fA-F]{6}$/.test(textColorHex) ? textColorHex : "#ffffff"} onChange={(event) => setTextColorHex(event.target.value)} />
              <input id="rt-text-color-hex" value={textColorHex} placeholder="#ffffff" onChange={(event) => setTextColorHex(event.target.value.slice(0, 7))} />
            </div>
          ) : null}
          <label htmlFor="rt-link-color">
            Content area link colors
            <Tip label="Content area link colors" text="Theme defaults follow the theme." />
          </label>
          <select id="rt-link-color" value={linkColor} onChange={(event) => setLinkColor(event.target.value as typeof linkColor)}>
            <option value="theme">Theme defaults</option>
            <option value="dark">On dark background</option>
            <option value="light">On light background</option>
          </select>
          <label htmlFor="rt-text-align">
            Text alignment
            <Tip label="Text alignment" text="A heading set to Auto follows this." />
          </label>
          <select id="rt-text-align" value={textAlign} onChange={(event) => setTextAlign(event.target.value as Align)}>
            {ALIGNS.map((align) => <option key={align} value={align}>{align[0].toUpperCase() + align.slice(1)}</option>)}
          </select>
        </Group>
      </div>
      <input name={jsonName} type="hidden" value={payload} />
      {mode === "text" ? <input name="body" type="hidden" value={text} /> : null}
    </div>
  );
}
