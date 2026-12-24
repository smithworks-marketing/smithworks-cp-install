import { registerSearchSection } from "@/lib/search-sections";

export function registerFavoritesSearchSection() {
  registerSearchSection({
    id: "favorites",
    extensionId: "favorites",
    title: "Favorites",
    subtitle: "",
    defaultOn: true,
  });
}
