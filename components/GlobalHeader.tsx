import { publicHeaderHtml } from "@/lib/header-public";
import { currentPerson } from "@/lib/session";
import { activeTheme } from "@/lib/data/operations";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export async function GlobalHeader({ suppressed = false }: { suppressed?: boolean }) {
  const person = await currentPerson();
  if (suppressed) {
    if (!person) return null;
    return (
      <div className="container d-flex justify-content-between align-items-center py-3">
        <p className="mb-0">Signed in</p>
        <form method="post" action="/sign-out"><button className="btn btn-outline-primary" type="submit">Sign out</button></form>
      </div>
    );
  }
  const theme = await activeTheme();
  const html = await publicHeaderHtml(theme?.theme_key || DEFAULT_THEME_KEY, person);
  if (!html) return null;
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
