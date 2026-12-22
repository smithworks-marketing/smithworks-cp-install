import { registerFavoritesSearchSection } from "@/core/extensions/favorites/section";
import { registerFiveStarSearchSection } from "@/core/extensions/five-star/section";

let ready = false;

// An extension adds a search section by registering it from its own file,
// then adding that call here so the section is available when Search loads.
export function ensureSearchSections() {
  if (ready) return;
  ready = true;
  registerFavoritesSearchSection();
  registerFiveStarSearchSection();
}
