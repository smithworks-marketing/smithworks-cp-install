import { cleanHtml } from "@/lib/html";
import { contentStyle, type ContentStyle } from "@/lib/content-style";
import { layoutId } from "@/lib/module-layouts";

export const HTML_LEVELS = ["h1", "h2", "h3", "h4", "h5", "h6", "p"] as const;
export const DISPLAY_SIZES = ["auto", "h1", "h2", "h3", "h4", "h5", "h6", "p", "l", "xl", "xxl", "xxxl"] as const;
export const THEME_COLORS = ["auto", "primary", "secondary", "tertiary", "white", "black", "dark", "light", "success", "info", "warning", "danger", "custom"] as const;
export const ALIGNS = ["left", "center", "right"] as const;
export const HEADING_ALIGNS = ["auto", "left", "center", "right"] as const;
export const BUTTON_STYLES = ["primary", "secondary", "tertiary", "gradient-one", "gradient-two", "white", "light", "black", "dark", "outline-primary", "outline-secondary", "outline-tertiary", "outline-white", "outline-dark", "simple-link"] as const;
export const BUTTON_SIZES = ["small", "default", "large"] as const;
export const LINK_TYPES = ["url", "page", "email", "phone", "search"] as const;
export const ICON_SIDES = ["left", "right"] as const;
export const ANCHORS = ["top left", "top center", "top right", "center left", "center center", "center right", "bottom left", "bottom center", "bottom right"] as const;
export const BRAND_COLORS = ["primary", "secondary", "tertiary", "body", "headings", "link", "dark", "light", "white", "black"] as const;
export const MODULE_WIDTHS = ["default", "small", "large", "full", "custom"] as const;
export const MODULE_HEIGHTS = ["default", "custom", "full"] as const;
export const MODULE_ALIGNS = ["top", "middle", "bottom"] as const;
export const COLUMN_BLURS = ["none", "light", "medium", "heavy"] as const;

export type HtmlLevel = (typeof HTML_LEVELS)[number];
export type DisplaySize = (typeof DISPLAY_SIZES)[number];
export type ThemeColor = (typeof THEME_COLORS)[number];
export type Align = (typeof ALIGNS)[number];
export type HeadingAlign = (typeof HEADING_ALIGNS)[number];
export type ButtonStyle = (typeof BUTTON_STYLES)[number];
export type ButtonSize = (typeof BUTTON_SIZES)[number];
export type LinkType = (typeof LINK_TYPES)[number];
export type IconSide = (typeof ICON_SIDES)[number];
export type Anchor = (typeof ANCHORS)[number];
export type BrandColor = (typeof BRAND_COLORS)[number];
export type ModuleWidth = (typeof MODULE_WIDTHS)[number];
export type ModuleHeight = (typeof MODULE_HEIGHTS)[number];
export type ModuleAlign = (typeof MODULE_ALIGNS)[number];
export type ColumnBlur = (typeof COLUMN_BLURS)[number];
export type BoxSpace = { marginTop: string; marginBottom: string; padTop: string; padRight: string; padBottom: string; padLeft: string };
export type HeightSetting = { height: ModuleHeight; custom: string; align: ModuleAlign };
export type HeightOverride = HeightSetting & { on: boolean };
export type HeroPaint = { brand: "" | BrandColor | "custom"; hex: string; opacity: string };
export const OUTER_EDGES = ["off", "top", "bottom", "both"] as const;
export type OuterEdge = (typeof OUTER_EDGES)[number];
export type LineBorder = { weight: string; color: HeroPaint };
export type OuterBorder = LineBorder & { edge: OuterEdge };
export type ModuleFrame = {
  width: ModuleWidth;
  custom: string;
  marginTop: string;
  marginBottom: string;
  padTop: string;
  padRight: string;
  padBottom: string;
  padLeft: string;
};

export type HeroHeading = {
  text: string;
  level: HtmlLevel;
  display: DisplaySize;
  color: ThemeColor;
  colorHex: string;
  colorOpacity: string;
  align: HeadingAlign;
  alignMd: "" | Align;
  alignSm: "" | Align;
  displayMd: "" | DisplaySize;
  displaySm: "" | DisplaySize;
  shadow: boolean;
  pad: boolean;
  padTop: string;
  padRight: string;
  padBottom: string;
  padLeft: string;
  className: string;
};

export type HeroButton = {
  text: string;
  link: string;
  linkType: LinkType;
  pageId: string;
  newTab: boolean;
  noFollow: boolean;
  style: ButtonStyle;
  size: ButtonSize;
  icon: string;
  iconSide: IconSide;
  iconText: boolean;
  iconSpace: string;
  margin: boolean;
  marginTop: string;
  marginRight: string;
  marginBottom: string;
  marginLeft: string;
};

export type HeroContent = {
  enabled: boolean;
  moduleId: string;
  moduleClass: string;
  layout: string;
  textStyle: ContentStyle;
  textColor: ThemeColor;
  textColorHex: string;
  linkColor: "theme" | "dark" | "light";
  textAlign: Align;
  textBoxAlign: HeadingAlign;
  buttonAlign: HeadingAlign;
  buttonAlignMd: "" | Align;
  buttonAlignSm: "" | Align;
  headings: HeroHeading[];
  text: string;
  image: string;
  anchor: Anchor;
  imageMd: string;
  anchorMd: "" | Anchor;
  imageSm: string;
  anchorSm: "" | Anchor;
  background: HeroPaint;
  overlay: HeroPaint;
  innerImage: string;
  innerAnchor: Anchor;
  innerImageMd: string;
  innerAnchorMd: "" | Anchor;
  innerImageSm: string;
  innerAnchorSm: "" | Anchor;
  innerBackground: HeroPaint;
  innerOverlay: HeroPaint;
  outerBorder: OuterBorder;
  innerBorder: LineBorder;
  boxBorder: LineBorder;
  columnBackground: HeroPaint;
  columnBlur: ColumnBlur;
  boxSpace: BoxSpace;
  buttons: HeroButton[];
  outer: ModuleFrame;
  inner: ModuleFrame;
  height: HeightSetting;
  heightDesktop: HeightOverride;
  heightTablet: HeightOverride;
  heightMobile: HeightOverride;
};

const DISPLAY_LABELS: Record<DisplaySize, string> = {
  auto: "Auto",
  h1: "H1",
  h2: "H2",
  h3: "H3",
  h4: "H4",
  h5: "H5",
  h6: "H6",
  p: "Paragraph",
  l: "L",
  xl: "XL",
  xxl: "XXL",
  xxxl: "XXXL",
};

const COLOR_LABELS: Record<string, string> = {
  auto: "Auto",
  primary: "Primary",
  secondary: "Secondary",
  tertiary: "Tertiary",
  body: "Body",
  headings: "Headings",
  link: "Link",
  dark: "Dark",
  light: "Light",
  white: "White",
  black: "Black",
  success: "Success",
  info: "Info",
  warning: "Warning",
  danger: "Danger",
  custom: "Custom",
};

const STYLE_LABELS: Record<ButtonStyle, string> = {
  primary: "Primary",
  secondary: "Secondary",
  tertiary: "Tertiary",
  "gradient-one": "Gradient One",
  "gradient-two": "Gradient Two",
  white: "White",
  light: "Light",
  black: "Black",
  dark: "Dark",
  "outline-primary": "Outline primary",
  "outline-secondary": "Outline secondary",
  "outline-tertiary": "Outline tertiary",
  "outline-white": "Outline white",
  "outline-dark": "Outline dark",
  "simple-link": "Simple link",
};

export function displayLabel(size: DisplaySize) {
  return DISPLAY_LABELS[size];
}

export function colorLabel(color: string) {
  return COLOR_LABELS[color] || color;
}

export function buttonStyleLabel(style: ButtonStyle) {
  return STYLE_LABELS[style];
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? value as T : fallback;
}

function textValue(value: unknown) {
  return String(value || "").trim();
}

export function printableModuleId(value: string) {
  return /^[A-Za-z][\w:-]*$/.test(value) ? value : "";
}

export function printableModuleClass(value: string) {
  return value.split(/\s+/).filter((token) => /^[A-Za-z_][\w:-]*$/.test(token)).join(" ");
}

export function blankHeading(): HeroHeading {
  return { text: "", level: "h1", display: "auto", color: "auto", colorHex: "", colorOpacity: "", align: "auto", alignMd: "", alignSm: "", displayMd: "", displaySm: "", shadow: false, pad: false, padTop: "", padRight: "", padBottom: "", padLeft: "", className: "" };
}

export function blankButton(): HeroButton {
  return { text: "", link: "", linkType: "url", pageId: "", newTab: false, noFollow: false, style: "primary", size: "default", icon: "", iconSide: "right", iconText: false, iconSpace: "8", margin: false, marginTop: "", marginRight: "", marginBottom: "", marginLeft: "" };
}

export function blankPaint(): HeroPaint {
  return { brand: "", hex: "", opacity: "" };
}

export function heroOuter(): ModuleFrame {
  return { width: "full", custom: "", marginTop: "0", marginBottom: "0", padTop: "0", padRight: "25", padBottom: "0", padLeft: "25" };
}

export function heroInner(): ModuleFrame {
  return { width: "default", custom: "", marginTop: "0", marginBottom: "0", padTop: "40", padRight: "0", padBottom: "40", padLeft: "0" };
}

export function heroBoxSpace(): BoxSpace {
  return { marginTop: "0", marginBottom: "0", padTop: "0", padRight: "0", padBottom: "0", padLeft: "0" };
}

export function heroHeight(): HeightSetting {
  return { height: "default", custom: "700", align: "middle" };
}

export function withoutFullHeight<T extends HeightSetting>(value: T): T {
  return value.height === "full" ? { ...value, height: "default" } : value;
}

export function heroHeightOverride(): HeightOverride {
  return { on: false, ...heroHeight() };
}

function frameFrom(value: unknown, fallback: ModuleFrame): ModuleFrame {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : null;
  if (!row) return fallback;
  const space = (key: "marginTop" | "marginBottom" | "padTop" | "padRight" | "padBottom" | "padLeft") => {
    if (row[key] === undefined || row[key] === null || row[key] === "") return fallback[key];
    const digits = textValue(row[key]).replace(/\D/g, "").slice(0, 3);
    return digits ? String(Math.min(400, Number(digits))) : fallback[key];
  };
  const customDigits = textValue(row.custom).replace(/\D/g, "").slice(0, 4);
  return {
    width: oneOf(row.width, MODULE_WIDTHS, fallback.width),
    custom: customDigits ? String(Math.min(4000, Number(customDigits))) : "",
    marginTop: space("marginTop"),
    marginBottom: space("marginBottom"),
    padTop: space("padTop"),
    padRight: space("padRight"),
    padBottom: space("padBottom"),
    padLeft: space("padLeft"),
  };
}

export const HEIGHT_RANGE_MESSAGE = "Height must be from 200 to 2000.";

export function customHeightSaveError(value: unknown): string {
  const walk = (node: unknown): string => {
    if (!node || typeof node !== "object") return "";
    if (Array.isArray(node)) {
      for (const item of node) {
        const error = walk(item);
        if (error) return error;
      }
      return "";
    }
    const row = node as Record<string, unknown>;
    const height = row.height;
    const shaped = (height === "default" || height === "custom" || height === "full") && "custom" in row && "align" in row;
    if (shaped && height === "custom" && row.on !== false) {
      const custom = String(row.custom ?? "").trim();
      if (!/^\d+$/.test(custom)) return HEIGHT_RANGE_MESSAGE;
      const pixels = Number(custom);
      if (pixels < 200 || pixels > 2000) return HEIGHT_RANGE_MESSAGE;
    }
    for (const child of Object.values(row)) {
      const error = walk(child);
      if (error) return error;
    }
    return "";
  };
  if (typeof value === "string") {
    try {
      return walk(JSON.parse(value));
    } catch {
      return "";
    }
  }
  return walk(value);
}

function heightFrom(value: unknown, fallback: HeightSetting): HeightSetting {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : null;
  if (!row) return fallback;
  const digits = textValue(row.custom).replace(/\D/g, "").slice(0, 4);
  const custom = digits ? String(Math.max(200, Math.min(2000, Number(digits)))) : fallback.custom;
  return {
    height: oneOf(row.height, MODULE_HEIGHTS, fallback.height),
    custom,
    align: oneOf(row.align, MODULE_ALIGNS, fallback.align),
  };
}

function overrideFrom(value: unknown): HeightOverride {
  const setting = heightFrom(value, heroHeight());
  const row = value && typeof value === "object" ? value as Record<string, unknown> : null;
  return { ...setting, on: row?.on === true };
}

export function columnBlurClass(blur: ColumnBlur) {
  return blur === "none" ? "" : `sw-blur-${blur}`;
}

function boxPixels(value: unknown) {
  const digits = textValue(value).replace(/\D/g, "").slice(0, 3);
  return digits ? String(Math.min(400, Number(digits))) : "0";
}

function boxSpaceFrom(value: unknown): BoxSpace {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const shared = row.padTop === undefined && row.pad !== undefined ? boxPixels(row.pad) : "0";
  const side = (key: "padTop" | "padRight" | "padBottom" | "padLeft") => row[key] === undefined ? shared : boxPixels(row[key]);
  return {
    marginTop: boxPixels(row.marginTop),
    marginBottom: boxPixels(row.marginBottom),
    padTop: side("padTop"),
    padRight: side("padRight"),
    padBottom: side("padBottom"),
    padLeft: side("padLeft"),
  };
}

function borderWeight(value: unknown) {
  const digits = textValue(value).replace(/\D/g, "").slice(0, 2);
  return digits ? String(Math.min(40, Number(digits))) : "0";
}

function lineBorderFrom(value: unknown): LineBorder {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return { weight: borderWeight(row.weight), color: paintFrom(row.color) };
}

function outerBorderFrom(value: unknown): OuterBorder {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return { edge: oneOf(row.edge, OUTER_EDGES, "off"), ...lineBorderFrom(value) };
}

export function lineBorderStyle(border: LineBorder) {
  const style: Record<string, string> = {};
  const color = paintColor(border.color);
  if (border.weight === "0" || !color) return style;
  style.border = `${border.weight}px solid ${color}`;
  return style;
}

export function outerBorderStyle(border: OuterBorder) {
  const style: Record<string, string> = {};
  const color = paintColor(border.color);
  if (border.edge === "off" || border.weight === "0" || !color) return style;
  const line = `${border.weight}px solid ${color}`;
  if (border.edge === "top" || border.edge === "both") style.borderTop = line;
  if (border.edge === "bottom" || border.edge === "both") style.borderBottom = line;
  return style;
}

export function contentBoxStyle(hero: Pick<HeroContent, "columnBackground" | "boxSpace" | "boxBorder">) {
  const style: Record<string, string> = { ...lineBorderStyle(hero.boxBorder) };
  const color = paintColor(hero.columnBackground);
  if (color) style.backgroundColor = color;
  const space = hero.boxSpace;
  if ([space.padTop, space.padRight, space.padBottom, space.padLeft].some((side) => side !== "0")) {
    style.padding = `${space.padTop}px ${space.padRight}px ${space.padBottom}px ${space.padLeft}px`;
  }
  if (space.marginTop !== "0") style.marginTop = `${space.marginTop}px`;
  if (space.marginBottom !== "0") style.marginBottom = `${space.marginBottom}px`;
  return style;
}

export function frameStyle(frame: ModuleFrame) {
  const style: Record<string, string> = {
    marginTop: `${frame.marginTop || "0"}px`,
    marginBottom: `${frame.marginBottom || "0"}px`,
    padding: `${frame.padTop || "0"}px ${frame.padRight || "0"}px ${frame.padBottom || "0"}px ${frame.padLeft || "0"}px`,
  };
  if (frame.width === "custom" && frame.custom) style["--sw-custom"] = `${frame.custom}px`;
  return style;
}

export function heightClass(hero: HeroContent) {
  const classes = [`sw-height-${hero.height.height}`, `sw-valign-${hero.height.align}`];
  const add = (name: string, override: HeightOverride) => {
    if (!override.on) return;
    classes.push(`has-height-${name}`, `sw-height-${name}-${override.height}`, `sw-valign-${name}-${override.align}`);
  };
  add("desktop", hero.heightDesktop);
  add("tablet", hero.heightTablet);
  add("mobile", hero.heightMobile);
  return classes.join(" ");
}

export function heightVars(hero: HeroContent) {
  const style: Record<string, string> = {};
  const set = (name: string, setting: HeightSetting) => {
    if (setting.height === "custom") style[name] = `${setting.custom || "700"}px`;
  };
  set("--sw-height", hero.height);
  if (hero.heightDesktop.on) set("--sw-height-desktop", hero.heightDesktop);
  if (hero.heightTablet.on) set("--sw-height-tablet", hero.heightTablet);
  if (hero.heightMobile.on) set("--sw-height-mobile", hero.heightMobile);
  return style;
}

function colorHex(value: unknown) {
  const digits = textValue(value).replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
  return digits ? `#${digits}` : "";
}

function opacityValue(value: unknown) {
  const digits = textValue(value).replace(/\D/g, "").slice(0, 3);
  return digits ? String(Math.min(100, Number(digits))) : "";
}

function side(value: unknown): string {
  const digits = textValue(value).replace(/\D/g, "").slice(0, 3);
  return digits ? String(Math.min(200, Number(digits))) : "";
}

function classTokens(value: unknown) {
  return textValue(value).split(/\s+/).filter((token) => /^[A-Za-z_][\w-]*$/.test(token)).slice(0, 8).join(" ");
}

function headingFrom(value: unknown, fallbackLevel: HtmlLevel, legacyAlign = false): HeroHeading {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const displayMd = oneOf(row.displayMd, DISPLAY_SIZES, "auto");
  const displaySm = oneOf(row.displaySm, DISPLAY_SIZES, "auto");
  const align = oneOf(row.align, HEADING_ALIGNS, "auto");
  return {
    text: textValue(row.text),
    level: oneOf(row.level, HTML_LEVELS, fallbackLevel),
    display: oneOf(row.display, DISPLAY_SIZES, "auto"),
    color: oneOf(row.color, THEME_COLORS, "auto"),
    colorHex: colorHex(row.colorHex),
    colorOpacity: opacityValue(row.colorOpacity),
    align: legacyAlign && align === "left" ? "auto" : align,
    alignMd: ALIGNS.includes(row.alignMd as Align) ? row.alignMd as Align : "",
    alignSm: ALIGNS.includes(row.alignSm as Align) ? row.alignSm as Align : "",
    displayMd: row.displayMd ? displayMd : "",
    displaySm: row.displaySm ? displaySm : "",
    shadow: row.shadow === true,
    pad: row.pad === true,
    padTop: side(row.padTop),
    padRight: side(row.padRight),
    padBottom: side(row.padBottom),
    padLeft: side(row.padLeft),
    className: classTokens(row.className),
  };
}

function paintFrom(value: unknown): HeroPaint {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const brand = row.brand === "custom" || BRAND_COLORS.includes(row.brand as BrandColor) ? row.brand as HeroPaint["brand"] : "";
  const digits = textValue(row.opacity).replace(/\D/g, "").slice(0, 3);
  return {
    brand,
    hex: textValue(row.hex).slice(0, 7),
    opacity: digits ? String(Math.min(100, Number(digits))) : "",
  };
}

function buttonFrom(value: unknown): HeroButton | null {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const text = textValue(row.text);
  if (!text) return null;
  return {
    text,
    link: textValue(row.link),
    linkType: oneOf(row.linkType, LINK_TYPES, "url"),
    pageId: /^[0-9a-f-]{36}$/i.test(String(row.pageId || "")) ? String(row.pageId) : "",
    newTab: row.newTab === true,
    noFollow: row.noFollow === true,
    style: oneOf(row.style, BUTTON_STYLES, "primary"),
    size: oneOf(row.size, BUTTON_SIZES, "default"),
    icon: textValue(row.icon),
    iconSide: oneOf(row.iconSide, ICON_SIDES, "right"),
    iconText: row.iconText === true,
    iconSpace: side(row.iconSpace) || "8",
    margin: row.margin === true,
    marginTop: side(row.marginTop),
    marginRight: side(row.marginRight),
    marginBottom: side(row.marginBottom),
    marginLeft: side(row.marginLeft),
  };
}

export function heroContent(value: unknown): HeroContent {
  const hero = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const legacyAlign = !("textAlign" in hero);
  const headings = Array.isArray(hero.headings)
    ? hero.headings.map((item, index) => headingFrom(item, index === 0 ? "h1" : "h2", legacyAlign)).filter((item) => item.text).slice(0, 20)
    : [];
  if (!headings.length && textValue(hero.heading)) {
    const legacy = textValue(hero.headingLevel);
    headings.push(headingFrom({ text: hero.heading, level: legacy === "h1" || legacy === "h2" || legacy === "h3" ? legacy : "h1" }, "h1"));
  }
  const buttons = Array.isArray(hero.buttons)
    ? hero.buttons.map(buttonFrom).filter((item): item is HeroButton => Boolean(item)).slice(0, 20)
    : [];
  if (!buttons.length && textValue(hero.link)) {
    buttons.push({ ...blankButton(), text: "Open", link: textValue(hero.link) });
  }
  const outerSurface = readSurface(hero, "");
  const innerSurface = readSurface(hero, "inner");
  return {
    enabled: hero.enabled !== false,
    moduleId: textValue(hero.moduleId).slice(0, 80),
    moduleClass: textValue(hero.moduleClass).slice(0, 200),
    layout: layoutId(hero.layout),
    textStyle: contentStyle(hero.textStyle),
    textColor: oneOf(hero.textColor, THEME_COLORS, "auto"),
    textColorHex: /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(hero.textColorHex || "")) ? String(hero.textColorHex) : "",
    linkColor: hero.linkColor === "dark" || hero.linkColor === "light" ? hero.linkColor : "theme",
    textAlign: oneOf(hero.textAlign, ALIGNS, "left"),
    textBoxAlign: oneOf(hero.textBoxAlign, HEADING_ALIGNS, "auto"),
    buttonAlign: oneOf(hero.buttonAlign, HEADING_ALIGNS, "auto"),
    buttonAlignMd: ALIGNS.includes(hero.buttonAlignMd as Align) ? hero.buttonAlignMd as Align : "",
    buttonAlignSm: ALIGNS.includes(hero.buttonAlignSm as Align) ? hero.buttonAlignSm as Align : "",
    headings,
    text: cleanHtml(textValue(hero.text)),
    image: outerSurface.image,
    anchor: outerSurface.anchor,
    imageMd: outerSurface.imageMd,
    anchorMd: outerSurface.anchorMd,
    imageSm: outerSurface.imageSm,
    anchorSm: outerSurface.anchorSm,
    background: outerSurface.background,
    overlay: outerSurface.overlay,
    innerImage: innerSurface.image,
    innerAnchor: innerSurface.anchor,
    innerImageMd: innerSurface.imageMd,
    innerAnchorMd: innerSurface.anchorMd,
    innerImageSm: innerSurface.imageSm,
    innerAnchorSm: innerSurface.anchorSm,
    innerBackground: innerSurface.background,
    innerOverlay: innerSurface.overlay,
    outerBorder: outerBorderFrom(hero.outerBorder),
    innerBorder: lineBorderFrom(hero.innerBorder),
    boxBorder: lineBorderFrom(hero.boxBorder),
    columnBackground: paintFrom(hero.columnBackground),
    columnBlur: oneOf(hero.columnBlur, COLUMN_BLURS, "none"),
    boxSpace: boxSpaceFrom(hero.boxSpace),
    buttons,
    outer: frameFrom(hero.outer, heroOuter()),
    inner: frameFrom(hero.inner, heroInner()),
    height: heightFrom(hero.height, heroHeight()),
    heightDesktop: overrideFrom(hero.heightDesktop),
    heightTablet: overrideFrom(hero.heightTablet),
    heightMobile: overrideFrom(hero.heightMobile),
  };
}

export function heroFromForm(form: FormData): HeroContent {
  const raw = String(form.get("heroJson") || "");
  let content: HeroContent;
  if (raw) {
    try {
      content = heroContent(JSON.parse(raw));
    } catch {
      content = heroContent({});
    }
  } else {
    content = heroContent({
      heading: form.get("heroHeading"),
      headingLevel: form.get("heroHeadingLevel"),
      text: form.get("heroText"),
      image: form.get("heroImage"),
      link: form.get("heroLink"),
    });
  }
  if (form.has("heroText")) content.text = cleanHtml(String(form.get("heroText") || ""));
  return content;
}

export function buttonClass(style: ButtonStyle, size: ButtonSize) {
  if (style === "simple-link") return "simple-link";
  const named = style.startsWith("outline-") ? `btn-outline-${style.slice(8)}` : style === "gradient-one" ? "btn-gradient-one" : style === "gradient-two" ? "btn-gradient-two" : `btn-${style}`;
  const sized = size === "small" ? " btn-sm" : size === "large" ? " btn-lg" : "";
  return `btn ${named}${sized}`;
}

export function buttonAddress(button: HeroButton, pages: ReadonlyMap<string, string> = new Map()) {
  if (button.linkType === "search") return "#search";
  if (button.linkType === "page") {
    const path = pages.get(button.pageId) || "";
    return path.startsWith("/") && !path.startsWith("//") ? path : "";
  }
  if (button.linkType === "email") return /^[^\s@]+@[^\s@]+$/.test(button.link) ? `mailto:${button.link}` : "";
  if (button.linkType === "phone") {
    const digits = button.link.replace(/[^\d+]/g, "");
    return digits ? `tel:${digits}` : "";
  }
  if (button.link.startsWith("/") && !button.link.startsWith("//")) return button.link;
  if (/^https?:\/\//.test(button.link)) return button.link;
  return "";
}

export function textBoxClass(align: HeadingAlign) {
  return align === "auto" ? "" : `sw-align-${align}`;
}

export function buttonGroupClass(hero: Pick<HeroContent, "buttonAlign" | "buttonAlignMd" | "buttonAlignSm">) {
  const classes: string[] = [];
  if (hero.buttonAlign !== "auto") classes.push(`sw-align-${hero.buttonAlign}`);
  if (hero.buttonAlignMd) classes.push(`sw-align-md-${hero.buttonAlignMd}`);
  if (hero.buttonAlignSm) classes.push(`sw-align-sm-${hero.buttonAlignSm}`);
  return classes.join(" ");
}

export function headingClass(heading: HeroHeading) {
  const classes = heading.align === "auto" ? [] : [`sw-align-${heading.align}`];
  if (heading.display !== "auto") classes.push(`sw-display-${heading.display}`);
  if (heading.color !== "auto" && heading.color !== "custom") classes.push(`sw-color-${heading.color}`);
  if (heading.alignMd) classes.push(`sw-align-md-${heading.alignMd}`);
  if (heading.alignSm) classes.push(`sw-align-sm-${heading.alignSm}`);
  if (heading.displayMd && heading.displayMd !== "auto") classes.push(`sw-display-md-${heading.displayMd}`);
  if (heading.displaySm && heading.displaySm !== "auto") classes.push(`sw-display-sm-${heading.displaySm}`);
  if (heading.shadow) classes.push("sw-text-shadow");
  classes.push(...heading.className.split(/\s+/).filter((token) => /^[A-Za-z_][\w-]*$/.test(token)));
  return classes.join(" ");
}

export function headingBox(heading: HeroHeading) {
  const style: Record<string, string> = {};
  if (heading.pad) {
    const edge = (value: string) => `${value || "0"}px`;
    style.padding = `${edge(heading.padTop)} ${edge(heading.padRight)} ${edge(heading.padBottom)} ${edge(heading.padLeft)}`;
  }
  if (heading.color === "custom") {
    const color = paintColor({ brand: "custom", hex: heading.colorHex, opacity: heading.colorOpacity });
    if (color) style.color = color;
  }
  return Object.keys(style).length ? style : undefined;
}

export function buttonBox(button: HeroButton) {
  const style: Record<string, string> = {};
  if (button.icon) style["--sw-icon-gap"] = `${button.iconSpace || "8"}px`;
  if (button.margin) {
    const edge = (value: string) => `${value || "0"}px`;
    style.margin = `${edge(button.marginTop)} ${edge(button.marginRight)} ${edge(button.marginBottom)} ${edge(button.marginLeft)}`;
  }
  return style;
}

const BRAND_COLOR: Record<BrandColor, string> = {
  primary: "var(--primary, #005287)",
  secondary: "var(--secondary, #c93520)",
  tertiary: "var(--tertiary, #cccccc)",
  body: "var(--body_color, #182120)",
  headings: "var(--headings_color, #182120)",
  link: "var(--link_color, #0072b2)",
  dark: "var(--dark, #333333)",
  light: "var(--light, #ededed)",
  white: "#ffffff",
  black: "#000000",
};

function safeHex(value: string) {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value) ? value : "";
}

function fileUrl(value: string) {
  if (/^[A-Za-z0-9_-]{8,}$/.test(value)) return `/files/${value}`;
  if (value.startsWith("/files/") && !value.includes("..") && !/["'()\\\s]/.test(value)) return value;
  return "";
}

export function paintColor(paint: HeroPaint) {
  const source = paint.brand === "custom" ? safeHex(paint.hex) : paint.brand ? BRAND_COLOR[paint.brand] : "";
  if (!source) return "";
  const opacity = paint.opacity === "" ? 100 : Math.max(0, Math.min(100, Number(paint.opacity) || 0));
  if (opacity >= 100) return source;
  if (opacity <= 0) return "transparent";
  return `color-mix(in srgb, ${source} ${opacity}%, transparent)`;
}

function readSurface(source: Record<string, unknown>, prefix: "" | "inner") {
  const read = (name: string) => source[prefix ? `${prefix}${name[0].toUpperCase()}${name.slice(1)}` : name];
  const anchorMd = read("anchorMd");
  const anchorSm = read("anchorSm");
  return {
    image: textValue(read("image")),
    anchor: oneOf(read("anchor"), ANCHORS, "center center"),
    imageMd: textValue(read("imageMd")),
    anchorMd: ANCHORS.includes(anchorMd as Anchor) ? anchorMd as Anchor : "" as const,
    imageSm: textValue(read("imageSm")),
    anchorSm: ANCHORS.includes(anchorSm as Anchor) ? anchorSm as Anchor : "" as const,
    background: paintFrom(read("background")),
    overlay: paintFrom(read("overlay")),
  };
}

function surfaceVars(prefix: string, surface: { image: string; anchor: Anchor; imageMd: string; anchorMd: "" | Anchor; imageSm: string; anchorSm: "" | Anchor; background: HeroPaint; overlay: HeroPaint }) {
  const style: Record<string, string> = { [`--${prefix}-position`]: surface.anchor };
  const image = fileUrl(surface.image);
  const imageMd = fileUrl(surface.imageMd);
  const imageSm = fileUrl(surface.imageSm);
  if (image) style[`--${prefix}-image`] = `url("${image}?inline=1&w=1600")`;
  if (imageMd) style[`--${prefix}-image-md`] = `url("${imageMd}?inline=1&w=800")`;
  if (imageSm) style[`--${prefix}-image-sm`] = `url("${imageSm}?inline=1&w=800")`;
  if (surface.anchorMd) style[`--${prefix}-position-md`] = surface.anchorMd;
  if (surface.anchorSm) style[`--${prefix}-position-sm`] = surface.anchorSm;
  const background = paintColor(surface.background);
  const overlay = paintColor(surface.overlay);
  if (background) style[`--${prefix}-bg`] = background;
  if (overlay) style[`--${prefix}-overlay`] = overlay;
  return style;
}

export function outerSurfaceStyle(hero: HeroContent) {
  return surfaceVars("sw-hero", hero);
}

export function innerSurfaceStyle(hero: HeroContent) {
  return surfaceVars("sw-inner", {
    image: hero.innerImage,
    anchor: hero.innerAnchor,
    imageMd: hero.innerImageMd,
    anchorMd: hero.innerAnchorMd,
    imageSm: hero.innerImageSm,
    anchorSm: hero.innerAnchorSm,
    background: hero.innerBackground,
    overlay: hero.innerOverlay,
  });
}

export function heroHasSurface(hero: HeroContent) {
  return Boolean(
    fileUrl(hero.image) || fileUrl(hero.imageMd) || fileUrl(hero.imageSm) || paintColor(hero.background) || paintColor(hero.overlay)
    || fileUrl(hero.innerImage) || fileUrl(hero.innerImageMd) || fileUrl(hero.innerImageSm) || paintColor(hero.innerBackground) || paintColor(hero.innerOverlay),
  );
}

const CONTENT_COLOR: Record<string, string> = {
  ...BRAND_COLOR,
  success: "var(--success, #0072b2)",
  info: "var(--info, #0072b2)",
  warning: "var(--warning, #c93520)",
  danger: "var(--danger, #c93520)",
};

export function contentTextColor(hero: Pick<HeroContent, "textColor" | "textColorHex">) {
  if (hero.textColor === "auto") return "";
  if (hero.textColor === "custom") return paintColor({ brand: "custom", hex: hero.textColorHex, opacity: "" });
  return CONTENT_COLOR[hero.textColor] || "";
}

export function contentLinkContext(hero: Pick<HeroContent, "textColor" | "linkColor">) {
  if (hero.linkColor === "dark" || hero.linkColor === "light") return hero.linkColor;
  if (hero.textColor === "white" || hero.textColor === "light") return "dark";
  return "";
}

export function contentCanvasDark(hero: Pick<HeroContent, "textColor" | "textColorHex">) {
  if (hero.textColor === "white" || hero.textColor === "light") return true;
  if (hero.textColor !== "custom") return false;
  const hex = hero.textColorHex;
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  if (!/^#[0-9a-fA-F]{6}$/.test(full)) return false;
  const red = Number.parseInt(full.slice(1, 3), 16);
  const green = Number.parseInt(full.slice(3, 5), 16);
  const blue = Number.parseInt(full.slice(5, 7), 16);
  return (red * 299 + green * 587 + blue * 114) / 1000 > 180;
}

export function heroStyle(hero: HeroContent) {
  const style: Record<string, string> = {};
  const content = contentTextColor(hero);
  if (content) style["--sw-content-color"] = content;
  return style;
}
