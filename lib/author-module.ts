import { heroInner, heroOuter, type ModuleFrame } from "@/lib/hero";
import { richTextContent, type RichTextContent } from "@/lib/rich-text";

export type AuthorContent = RichTextContent & {
  showImage: boolean;
  showName: boolean;
  showBio: boolean;
};

function frame(value: unknown, fallback: ModuleFrame): ModuleFrame {
  if (!value || typeof value !== "object") return fallback;
  return value as ModuleFrame;
}

export function authorContent(value: unknown): AuthorContent {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const outer = frame(raw.outer, { ...heroOuter(), padTop: "50", padBottom: "50" });
  const inner = frame(raw.inner, { ...heroInner(), width: "small", padTop: "0", padBottom: "0" });
  const base = richTextContent({ ...raw, headings: [], text: "", outer, inner });
  return {
    ...base,
    showImage: raw.showImage !== false,
    showName: raw.showName !== false,
    showBio: raw.showBio !== false,
  };
}

export function authorHasContent(content: AuthorContent, profile: { name: string; bio: string; image: string }) {
  if (content.enabled === false) return false;
  if (content.showName && profile.name) return true;
  if (content.showBio && profile.bio) return true;
  if (content.showImage && (profile.image || profile.name)) return true;
  return false;
}
