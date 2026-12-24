import { fiveStarDisplay, type FiveStarDisplay } from "@/lib/five-star-slot";
import { richTextContent, type RichTextContent } from "@/lib/rich-text";

export type FiveStarContent = RichTextContent & { display: FiveStarDisplay };

export function fiveStarContent(value: unknown): FiveStarContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return { ...richTextContent(raw), display: fiveStarDisplay(raw.display) };
}
