import { canUseSearch } from "@/lib/extension-state";
import { readSearchPanel } from "@/lib/search-panel";

export async function authorPagesOpen(personId: string | null) {
  if (await canUseSearch(personId)) return true;
  if (personId) return false;
  return (await readSearchPanel()).authorPublic === true;
}
