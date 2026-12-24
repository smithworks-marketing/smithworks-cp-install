import { TRY_AGAIN_START, type TryAgain } from "@/lib/try-again";

export type SavedCouldNotLoadPage = {
  title: string;
  admin: boolean;
  before: string;
  html: string;
  after: string;
  tryAgain?: TryAgain;
  themeCss?: string;
  fontCss?: string;
  publicClass?: string;
  variables?: Record<string, string>;
};

export async function fetchCouldNotLoadPage(path: string) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const response = await fetch(`/api/could-not-load?path=${encodeURIComponent(path)}`, { cache: "no-store" });
      if (response.ok) {
        const body = await response.json() as SavedCouldNotLoadPage;
        if (body?.html) return body;
      }
    } catch {
      /* The saved page is requested again. */
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
  }
  return null;
}

export function savedTryAgain(page: SavedCouldNotLoadPage | null) {
  return page?.tryAgain || TRY_AGAIN_START;
}
