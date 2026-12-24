import { registerSearchSection } from "@/lib/search-sections";

export function registerFiveStarSearchSection() {
  registerSearchSection({
    id: "top-rated",
    extensionId: "five-star",
    title: "Top rated",
    subtitle: "",
  });
}
