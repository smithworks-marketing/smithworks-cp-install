import type { ContentStyle } from "@/lib/content-style";
import { blankPicture, pictureFrame, type PictureFrame } from "@/lib/picture-frame";
import {
  blankHeading,
  heroContent,
  type Align,
  type BoxSpace,
  type ColumnBlur,
  type HeroButton,
  type HeroContent,
  type HeroHeading,
  type HeroPaint,
  type LineBorder,
  type ThemeColor,
} from "@/lib/hero";

const ROW_COUNTS = ["1", "2", "3", "4", "6"] as const;
const DOT_ON: HeroPaint = { brand: "primary", hex: "", opacity: "100" };
const DOT_IDLE: HeroPaint = { brand: "dark", hex: "", opacity: "100" };

export type RowCount = (typeof ROW_COUNTS)[number];
export type RowChoice = RowCount | "same";
export type CardsDisplay = "cards" | "section";
export type ImageSide = "left" | "right" | "alternate";

export type CardPiece = {
  name: string;
  image: string;
  picture: PictureFrame;
  headings: HeroHeading[];
  text: string;
  textStyle: ContentStyle;
  buttons: HeroButton[];
};

export type CardLook = {
  textColor: ThemeColor;
  textColorHex: string;
  linkColor: "theme" | "dark" | "light";
  textAlign: Align;
  textAlignMd: "" | Align;
  textAlignSm: "" | Align;
  columnBackground: HeroPaint;
  columnBlur: ColumnBlur;
  boxBorder: LineBorder;
  boxSpace: BoxSpace;
};

export type CardsContent = HeroContent & {
  display: CardsDisplay;
  imageSide: ImageSide;
  buttonFlow: "stack" | "inline";
  perRowXl: RowCount;
  perRowLg: RowChoice;
  perRowMd: RowChoice;
  perRowSm: RowCount;
  gutter: string;
  slider: boolean;
  arrows: boolean;
  arrowImage: string;
  dots: boolean;
  dotColor: HeroPaint;
  dotIdle: HeroPaint;
  autoplay: boolean;
  autoplaySeconds: string;
  marquee: boolean;
  bounce: boolean;
  cardStyle: CardLook;
  footerAlign: Align;
  footerAlignMd: "" | Align;
  footerAlignSm: "" | Align;
  cards: CardPiece[];
};

function record(value: unknown) {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function rowCount(value: unknown, fallback: RowCount): RowCount {
  return ROW_COUNTS.includes(value as RowCount) ? value as RowCount : fallback;
}

function rowChoice(value: unknown, fallback: RowChoice): RowChoice {
  if (value === "same") return "same";
  return ROW_COUNTS.includes(value as RowCount) ? value as RowCount : fallback;
}

function whole(value: unknown, fallback: string, max: number) {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 3);
  if (!digits) return fallback;
  return String(Math.min(max, Number(digits)));
}

function seconds(value: unknown) {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 2);
  const count = Number(digits);
  if (!count) return "5";
  return String(Math.min(30, Math.max(1, count)));
}

function paintOr(value: unknown, fallback: HeroPaint) {
  if (!value || typeof value !== "object") return fallback;
  return heroContent({ columnBackground: value }).columnBackground;
}

function screenAlign(value: unknown): "" | Align {
  return value === "left" || value === "center" || value === "right" ? value : "";
}

function placedAlign(value: unknown, fallback: Align): Align {
  return screenAlign(value) || fallback;
}

function lookFrom(value: unknown): CardLook {
  const row = record(value);
  const hero = heroContent(value);
  return {
    textColor: hero.textColor,
    textColorHex: hero.textColorHex,
    linkColor: hero.linkColor,
    textAlign: hero.textAlign,
    textAlignMd: screenAlign(row.textAlignMd),
    textAlignSm: screenAlign(row.textAlignSm),
    columnBackground: hero.columnBackground,
    columnBlur: hero.columnBlur,
    boxBorder: hero.boxBorder,
    boxSpace: hero.boxSpace,
  };
}

function cardFilled(card: CardPiece) {
  return Boolean(card.image || card.headings.length || card.text.trim() || card.buttons.length);
}

function cardPiece(value: unknown): CardPiece | null {
  const row = record(value);
  const image = String(row.image || "").trim().slice(0, 500);
  const source = { ...row };
  delete source.image;
  const hero = heroContent(source);
  const headings = !Array.isArray(row.headings) && String(row.heading || "").trim()
    ? hero.headings.map((heading, index) => index === 0 ? { ...heading, level: "h3" as const } : heading)
    : hero.headings;
  const piece: CardPiece = {
    name: String(row.name || "").trim().slice(0, 80),
    image,
    picture: pictureFrame(row.picture),
    headings,
    text: hero.text,
    textStyle: hero.textStyle,
    buttons: hero.buttons,
  };
  return cardFilled(piece) ? piece : null;
}

export function blankCardHeading(): HeroHeading {
  return { ...blankHeading(), level: "h2" };
}

export function blankCard(): CardPiece {
  return {
    name: "",
    image: "",
    picture: blankPicture(),
    headings: [],
    text: "",
    textStyle: "default",
    buttons: [],
  };
}

export function cardsContent(value: unknown): CardsContent {
  const raw = record(value);
  const shell = heroContent(raw);
  const legacy = !Array.isArray(raw.cards) && (raw.arrangement === "stack" || raw.arrangement === "slider" || Array.isArray(raw.items));
  const list = Array.isArray(raw.cards) ? raw.cards : Array.isArray(raw.items) ? raw.items : [];
  const across = raw.across === "2" || raw.across === "3" ? raw.across : "";
  return {
    ...shell,
    display: raw.display === "section" ? "section" : "cards",
    imageSide: raw.imageSide === "right" || raw.imageSide === "alternate" ? raw.imageSide : "left",
    buttonFlow: raw.buttonFlow === "stack" ? "stack" : "inline",
    perRowXl: rowCount(raw.perRowXl, across || "3"),
    perRowLg: rowChoice(raw.perRowLg, "same"),
    perRowMd: rowChoice(raw.perRowMd, "same"),
    perRowSm: rowCount(raw.perRowSm, "1"),
    gutter: whole(raw.gutter, "24", 200),
    slider: typeof raw.slider === "boolean" ? raw.slider : raw.arrangement === "slider",
    arrows: raw.arrows !== false,
    arrowImage: String(raw.arrowImage || "").trim().slice(0, 500),
    dots: raw.dots !== false,
    dotColor: paintOr(raw.dotColor, DOT_ON),
    dotIdle: paintOr(raw.dotIdle, DOT_IDLE),
    autoplay: raw.autoplay === true,
    autoplaySeconds: seconds(raw.autoplaySeconds),
    marquee: raw.marquee === true,
    bounce: raw.bounce === true,
    cardStyle: lookFrom(raw.cardStyle ?? {
      columnBackground: { brand: "light", hex: "", opacity: "100" },
      boxSpace: { marginTop: "0", marginBottom: "0", padTop: "20", padRight: "20", padBottom: "20", padLeft: "20" },
    }),
    footerAlign: placedAlign(raw.footerAlign, "left"),
    footerAlignMd: screenAlign(raw.footerAlignMd),
    footerAlignSm: screenAlign(raw.footerAlignSm),
    cards: list.map(cardPiece).filter((card): card is CardPiece => Boolean(card)).slice(0, 24),
  };
}

export function cardsHasContent(content: CardsContent) {
  if (content.enabled === false) return false;
  return Boolean(content.headings.length || content.text.trim() || content.cards.length || content.buttons.length);
}

export function cardsPerRow(content: CardsContent) {
  const xl = Number(content.perRowXl);
  const lg = content.perRowLg === "same" ? xl : Number(content.perRowLg);
  const md = content.perRowMd === "same" ? lg : Number(content.perRowMd);
  return { xl, lg, md, sm: Number(content.perRowSm) };
}

export function cardsFileAddress(value: string) {
  if (/^[A-Za-z0-9_-]{8,}$/.test(value)) return `/files/${value}`;
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("..")) return value;
  return "";
}
