import { HeadingHelp } from "@/components/HeadingHelp";
import { MenuStudio } from "@/components/MenuStudio";
import { listGroups } from "@/lib/data/operations";
import { linkGroupIds, listMenuLinks, listMenus, type LinkRow } from "@/lib/menu";
import { query } from "@/lib/data/db";

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ error?: string; menu?: string }> }) {
  const { error, menu } = await searchParams;
  const [menus, groups, pages] = await Promise.all([
    listMenus(),
    listGroups(),
    query<Array<{ id: string; title: string; status: string; slug: string; is_homepage: number }>>(
      "SELECT id, title, status, slug, is_homepage FROM pages WHERE company_id IS NULL AND status <> 'archived' ORDER BY title",
    ),
  ]);
  const current = menus.find((item) => item.id === menu) || menus[0];
  const links = current ? arrange(await listMenuLinks(current.id)) : [];
  const marks = await linkGroupIds(links.map((link) => link.id));
  const assignable = groups.filter((group) => group.group_key !== "staff");
  return (
    <main>
      <HeadingHelp title="Menus" text="A site can hold more than one menu. Choose one in Appearance, then Header, to show it." />
      {error ? <p className="error">{error}</p> : null}
      {current ? (
        <MenuStudio
          menus={menus.map((item) => ({ id: item.id, name: item.name }))}
          menuId={current.id}
          menuName={current.name}
          main={current.menu_key === "main"}
          pages={pages.map((page) => ({ id: page.id, title: page.title, status: page.status, path: page.is_homepage ? "/" : `/${page.slug}` }))}
          groups={assignable.map((group) => ({ id: group.id, name: group.name }))}
          items={links.map((link) => ({
            id: link.id,
            label: link.label,
            kind: link.kind,
            pageId: link.page_id || "",
            destination: link.destination,
            parentId: link.parent_id || "",
            iconId: link.icon_id,
            iconOnly: Boolean(link.icon_only),
            iconSide: link.icon_side === "right" ? "right" : "left",
            newWindow: Boolean(link.new_window),
            groupIds: marks.get(link.id) || [],
            pageTitle: link.page_title || "",
          }))}
        />
      ) : null}
    </main>
  );
}

function arrange(links: LinkRow[]) {
  const rows: LinkRow[] = [];
  for (const link of links) {
    if (link.parent_id) continue;
    rows.push(link);
    rows.push(...links.filter((item) => item.parent_id === link.id));
  }
  for (const link of links) {
    if (!rows.includes(link)) rows.push({ ...link, parent_id: null });
  }
  return rows;
}
