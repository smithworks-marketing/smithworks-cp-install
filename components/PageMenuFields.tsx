"use client";

import { useState } from "react";
import { FieldHelp } from "@/components/FieldHelp";

export function PageMenuFields({
  menus,
  parents,
  link,
  locked = false,
}: {
  menus: Array<{ id: string; name: string }>;
  parents: Array<{ id: string; menuId: string; label: string }>;
  link: { enabled: boolean; title: string; menuId: string; parentId: string; weight: number };
  locked?: boolean;
}) {
  const [enabled, setEnabled] = useState(link.enabled);
  const [menuId, setMenuId] = useState(link.menuId || menus[0]?.id || "");
  const choices = parents.filter((item) => item.menuId === menuId);
  return (
    <>
      <input type="hidden" name="menuForm" value="1" />
      <div className="label-row">
        <label><input name="menuLink" type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Provide a menu link</label>
        <FieldHelp label="Provide a menu link" text="Adds this page to one menu. The menu screen builds the rest of the tree." />
      </div>
      {enabled ? (
        <>
          <label htmlFor="menuLinkTitle">Menu link title</label>
          <input id="menuLinkTitle" name="menuLinkTitle" defaultValue={link.title} />
          <label htmlFor="menuId">Menu</label>
          <select id="menuId" name="menuId" value={menuId} onChange={(event) => setMenuId(event.target.value)}>
            {menus.map((menu) => <option key={menu.id} value={menu.id}>{menu.name}</option>)}
          </select>
          <label htmlFor="menuParent">Parent</label>
          {locked ? <input type="hidden" name="menuParent" value="" /> : null}
          <select key={menuId} id="menuParent" name={locked ? undefined : "menuParent"} defaultValue={choices.some((item) => item.id === link.parentId) ? link.parentId : ""} disabled={locked}>
            <option value="">Top</option>
            {choices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          {locked ? <p className="muted">This item has items under it, so it stays at the top.</p> : null}
          <label htmlFor="menuWeight">Weight</label>
          <input id="menuWeight" name="menuWeight" type="number" defaultValue={link.weight} />
          <p className="muted">A lower weight sits higher.</p>
        </>
      ) : null}
    </>
  );
}
