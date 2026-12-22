import { heroContent, type Align, type HeadingAlign, type HeroButton } from "@/lib/hero";
import { pictureFrame, type PictureFrame } from "@/lib/picture-frame";
import { mediaEmbedSrc } from "@/lib/media-embed";
import { richTextAsHero, richTextContent, richTextHasContent, type RichTextContent } from "@/lib/rich-text";

export type MediaKind = "image" | "embed" | "video";

export type MediaContent = RichTextContent & {
  mediaKind: MediaKind | "";
  mediaFile: string;
  mediaEmbed: string;
  picture: PictureFrame;
  buttons: HeroButton[];
  buttonAlign: HeadingAlign;
  buttonAlignMd: "" | Align;
  buttonAlignSm: "" | Align;
};

function kindValue(value: unknown): MediaKind | "" {
  return value === "image" || value === "embed" || value === "video" ? value : "";
}

function fileAddress(value: string) {
  if (/^[A-Za-z0-9_-]{8,}$/.test(value)) return `/files/${value}`;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return "";
}

export function mediaContent(value: unknown): MediaContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const rich = richTextContent(value);
  const hero = heroContent(value);
  return {
    ...rich,
    mediaKind: kindValue(raw.mediaKind),
    mediaFile: String(raw.mediaFile || "").trim().slice(0, 500),
    mediaEmbed: String(raw.mediaEmbed || "").trim().slice(0, 4000),
    picture: pictureFrame(raw.picture),
    buttons: hero.buttons,
    buttonAlign: hero.buttonAlign,
    buttonAlignMd: hero.buttonAlignMd,
    buttonAlignSm: hero.buttonAlignSm,
  };
}

export function blankMedia(): MediaContent {
  return mediaContent({});
}

export function mediaAsHero(content: MediaContent) {
  return {
    ...richTextAsHero(content),
    buttons: content.buttons,
    buttonAlign: content.buttonAlign,
    buttonAlignMd: content.buttonAlignMd,
    buttonAlignSm: content.buttonAlignSm,
  };
}

export function mediaFileAddress(content: MediaContent) {
  if (content.mediaKind !== "image" && content.mediaKind !== "video") return "";
  return fileAddress(content.mediaFile);
}

export function mediaHasContent(content: MediaContent) {
  if (content.enabled === false) return false;
  const file = Boolean(mediaFileAddress(content));
  const embed = content.mediaKind === "embed" && Boolean(mediaEmbedSrc(content.mediaEmbed));
  const buttons = content.buttons.some((button) => button.text.trim());
  return richTextHasContent(content) || file || embed || buttons;
}
