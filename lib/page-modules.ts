export const PAGE_BODY_MODULES = ["hero", "cards", "rich-text", "form"] as const;

export type PageBodyModule = (typeof PAGE_BODY_MODULES)[number];
