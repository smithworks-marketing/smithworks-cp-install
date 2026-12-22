export const FIVE_STAR_DISPLAYS = ["stars", "total", "comments", "people"] as const;
export type FiveStarDisplay = (typeof FIVE_STAR_DISPLAYS)[number];
export type FiveStarComments = "off" | "collect" | "display";
export type FiveStarSettings = { comments: FiveStarComments; ratedColor: string; emptyColor: string };

export function fiveStarHex(value: unknown) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : "";
}

export function fiveStarSettings(value: unknown): FiveStarSettings {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const comments = raw.comments === "collect" || raw.comments === "display" ? raw.comments : "off";
  return { comments, ratedColor: fiveStarHex(raw.ratedColor), emptyColor: fiveStarHex(raw.emptyColor) };
}

export function fiveStarDisplay(value: unknown): FiveStarDisplay {
  return FIVE_STAR_DISPLAYS.includes(value as FiveStarDisplay) ? value as FiveStarDisplay : "total";
}

export function fiveStarSlot(input: { pageId: string; display?: unknown; preview?: boolean }) {
  const pageId = escapeAttr(input.pageId);
  const display = fiveStarDisplay(input.display);
  const preview = input.preview ? "1" : "0";
  const inner = input.preview ? previewStars(display) : "";
  return `<div class="sw-five-star" data-five-star data-page-id="${pageId}" data-display="${display}" data-preview="${preview}">${inner}</div>`;
}

function previewStars(display: FiveStarDisplay) {
  const star = `<svg class="sw-five-star-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 3.2 2.4 5.3 5.8.6-4.4 3.9 1.3 5.7L12 16.8 6.9 18.7l1.3-5.7L3.8 9.1l5.8-.6z"/></svg>`;
  const empty = star.replace("sw-five-star-star", "sw-five-star-star is-empty");
  const stars = `${star}${star}${star}${star}${empty}`;
  if (display === "stars") return `<div class="sw-five-star-stars" aria-label="4 stars">${stars}</div>`;
  return `<p class="sw-five-star-total"><span class="sw-five-star-stars" aria-hidden="true">${stars}</span> 4.0 · 12 ratings</p>`;
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
