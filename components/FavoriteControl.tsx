import { favoriteAction } from "@/app/search/actions";
import { enabledExtensionIds } from "@/lib/extension-state";
import { favoriteSaved } from "@/lib/favorites";
import { currentPerson } from "@/lib/session";

export async function FavoriteControl({ pageId, returnTo }: { pageId: string; returnTo: string }) {
  const person = await currentPerson();
  if (!person || !(await enabledExtensionIds()).has("favorites")) return null;
  const saved = await favoriteSaved(person.id, pageId);
  return (
    <form action={favoriteAction} className="favorite-form">
      <input type="hidden" name="pageId" value={pageId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <button type="submit" aria-pressed={saved} aria-label={saved ? "Remove favorite" : "Save"}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" /></svg>
      </button>
    </form>
  );
}
