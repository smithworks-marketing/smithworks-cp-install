import { heroInner, heroOuter } from "@/lib/hero";
import { richTextContent, type RichTextContent } from "@/lib/rich-text";

export type HeadlinesContent = RichTextContent & {
  showImage: boolean;
  showName: boolean;
  linkName: boolean;
  showDate: boolean;
  showFavorite: boolean;
  showTags: boolean;
};

function flag(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function headlinesContent(value: unknown): HeadlinesContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const base = richTextContent({ ...raw, text: "" });
  return {
    ...base,
    text: "",
    outer: base.outer.width ? base.outer : heroOuter(),
    inner: base.inner.width ? base.inner : heroInner(),
    showImage: flag(raw.showImage, true),
    showName: flag(raw.showName, true),
    linkName: flag(raw.linkName, true),
    showDate: flag(raw.showDate, false),
    showFavorite: flag(raw.showFavorite, true),
    showTags: flag(raw.showTags, true),
  };
}
