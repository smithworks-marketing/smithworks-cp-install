"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent } from "react";
import { menuAction } from "@/app/admin/menu/actions";
import { ConfirmModal } from "@/components/ConfirmModal";
import { EditorDialog } from "@/components/EditorDialog";
import { IconDialog, MenuIcon } from "@/components/IconDialog";
import { TableIcon } from "@/components/TableIcon";
import { BUTTON_ICONS } from "@/lib/icons";
import type { MenuDraftItem } from "@/lib/menu";
import { menuDropPlace, moveMenuItem, type MenuDrop } from "@/lib/menu-order";

type Draft = MenuDraftItem & { pageTitle: string };
type PageChoice = { id: string; title: string; status: string; path: string };

export function MenuStudio({
  menus,
  menuId,
  menuName,
  main,
  items,
  pages,
  groups,
}: {
  menus: Array<{ id: string; name: string }>;
  menuId: string;
  menuName: string;
  main: boolean;
  items: Draft[];
  pages: PageChoice[];
  groups: Array<{ id: string; name: string }>;
}) {
  const [draft, setDraft] = useState(items);
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState("");
  const [adding, setAdding] = useState(false);
  const [linkQuery, setLinkQuery] = useState("");
  const [closed, setClosed] = useState<string[]>([]);
  const [dragId, setDragId] = useState("");
  const [drop, setDrop] = useState<MenuDrop | null>(null);
  const dropRef = useRef<MenuDrop | null>(null);
  const [focusId, setFocusId] = useState("");
  const [pendingDelete, setPendingDelete] = useState("");
  const [iconFor, setIconFor] = useState("");
  const dirty = snapshot(draft) !== snapshot(items);
  const removing = draft.find((item) => item.id === pendingDelete);

  useEffect(() => {
    if (!focusId) return;
    document.getElementById(`nav-label-${focusId}`)?.focus();
    setFocusId("");
  }, [focusId]);

  useEffect(() => {
    function close(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest(".nav-menu-pop, .editor-dialog, .modal-backdrop")) return;
      setPanel("");
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const allow = useRef(false);
  const [pending, setPending] = useState<{ message: string; confirmLabel: string; danger?: boolean; run: () => void } | null>(null);

  function leave(event: FormEvent<HTMLFormElement> | ReactMouseEvent<HTMLAnchorElement>) {
    if (!dirty || allow.current) {
      allow.current = false;
      return;
    }
    event.preventDefault();
    const target = event.currentTarget;
    setPending({
      message: "This menu has changes that are not saved.",
      confirmLabel: "Continue",
      run: () => {
        allow.current = true;
        if (target instanceof HTMLFormElement) target.requestSubmit();
        else if (target instanceof HTMLAnchorElement) window.location.assign(target.href);
      },
    });
  }

  function askDelete(event: FormEvent<HTMLFormElement>) {
    if (allow.current) {
      allow.current = false;
      return;
    }
    event.preventDefault();
    const form = event.currentTarget;
    setPending({
      message: dirty ? `Delete ${menuName}? Changes that are not saved will be discarded.` : `Delete ${menuName}?`,
      confirmLabel: "Delete",
      danger: true,
      run: () => {
        allow.current = true;
        form.requestSubmit();
      },
    });
  }

  function toggle(name: string) {
    setPanel((current) => current === name ? "" : name);
    setAdding(false);
  }

  function change(id: string, patch: Partial<Draft>) {
    setDraft((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  function addItem() {
    const id = `new:${crypto.randomUUID()}`;
    setDraft((current) => [...current, blankDraft(id, "")]);
    setFocusId(id);
    setPanel("");
  }

  function removeItem(id: string) {
    setDraft((current) => current.filter((item) => item.id !== id && item.parentId !== id));
    setPendingDelete("");
    setPanel("");
  }

  function revert() {
    setDraft(items);
    setPanel("");
    setAdding(false);
    setLinkQuery("");
    setClosed([]);
    setDragId("");
    setDrop(null);
    setPendingDelete("");
  }

  function addChild(item: Draft) {
    if (item.parentId) return;
    const id = `new:${crypto.randomUUID()}`;
    setDraft((current) => {
      const next = [...current];
      next.splice(placeAfter(next, item.id), 0, blankDraft(id, item.id));
      return next;
    });
    setClosed((current) => current.filter((row) => row !== item.id));
    setFocusId(id);
    setPanel("");
  }

  function addBelow(item: Draft) {
    const id = `new:${crypto.randomUUID()}`;
    setDraft((current) => {
      const next = [...current];
      next.splice(placeAfter(next, item.id), 0, blankDraft(id, item.parentId));
      return next;
    });
    setFocusId(id);
    setPanel("");
  }

  function cloneItem(item: Draft) {
    const id = `new:${crypto.randomUUID()}`;
    setDraft((current) => {
      const next = [...current];
      next.splice(placeAfter(next, item.id), 0, { ...item, id, groupIds: [...item.groupIds] });
      return next;
    });
    setFocusId(id);
    setPanel("");
  }

  function replaceKind(item: Draft, kind: Draft["kind"]) {
    if (kind === "page") change(item.id, { kind, destination: "" });
    else if (kind === "parameter") change(item.id, { kind, destination: item.kind === "parameter" ? item.destination : "" });
    else if (kind === "none") change(item.id, { kind, pageId: "", destination: "", pageTitle: "" });
    else change(item.id, { kind, pageId: "", destination: item.kind === kind ? item.destination : "", pageTitle: "" });
    setLinkQuery("");
    setPanel(`type:${item.id}`);
  }

  const rows = visibleRows(draft, closed);
  const iconItem = draft.find((item) => item.id === iconFor);
  const menuMatches = menus.filter((menu) => menu.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="nav-menu">
      <div className="nav-menu-bar">
        <div className="nav-menu-pop">
          <button type="button" className="nav-menu-switch" aria-expanded={panel === "switch"} onClick={() => toggle("switch")}>
            {menuName}
            <Caret />
          </button>
          {panel === "switch" ? (
            <div className="nav-menu-popover">
              <input aria-label="Search menus" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} />
              <ul>
                {menuMatches.map((menu) => (
                  <li key={menu.id}>
                    <a href={`/admin/menu?menu=${menu.id}`} aria-current={menu.id === menuId ? "page" : undefined} onClick={leave}>{menu.name}</a>
                  </li>
                ))}
              </ul>
              {adding ? (
                <form action={menuAction} onSubmit={leave}>
                  <input type="hidden" name="action" value="create" />
                  <input name="name" required placeholder="Menu name" aria-label="Menu name" autoFocus />
                  <button className="nav-menu-commit" type="submit">Add</button>
                </form>
              ) : (
                <button type="button" className="nav-menu-add" onClick={() => setAdding(true)}>+ Add menu</button>
              )}
            </div>
          ) : null}
        </div>
        <div className="nav-menu-tools">
          <div className="nav-menu-pop">
            <button type="button" className="secondary" aria-expanded={panel === "more" || panel === "rename"} onClick={() => toggle("more")}>
              More
              <Caret />
            </button>
            {panel === "more" || panel === "rename" ? (
              <div className="nav-menu-popover nav-menu-more">
                {panel === "rename" ? (
                  <form action={menuAction} onSubmit={leave}>
                    <input type="hidden" name="action" value="rename" />
                    <input type="hidden" name="menuId" value={menuId} />
                    <label htmlFor="nav-rename">Name</label>
                    <input id="nav-rename" name="name" defaultValue={menuName} required autoFocus />
                    <button className="nav-menu-commit" type="submit">Rename</button>
                  </form>
                ) : (
                  <>
                    <button type="button" onClick={() => setPanel("rename")}>Rename</button>
                    <form action={menuAction} onSubmit={leave}>
                      <input type="hidden" name="action" value="clone" />
                      <input type="hidden" name="menuId" value={menuId} />
                      <button type="submit">Clone</button>
                    </form>
                    {main ? null : (
                      <form action={menuAction} onSubmit={askDelete}>
                        <input type="hidden" name="action" value="delete" />
                        <input type="hidden" name="menuId" value={menuId} />
                        <button className="nav-menu-delete" type="submit">Delete</button>
                      </form>
                    )}
                  </>
                )}
              </div>
            ) : null}
          </div>
          <button type="button" className="secondary" disabled={!dirty} onClick={revert}>Cancel</button>
          <form action={menuAction}>
            <input type="hidden" name="action" value="save" />
            <input type="hidden" name="menuId" value={menuId} />
            <input type="hidden" name="tree" value={JSON.stringify(draft.map(stored))} />
            <button type="submit" className={dirty ? undefined : "secondary"} disabled={!dirty}>Save</button>
          </form>
        </div>
      </div>
      {rows.length ? (
        <ul className="nav-menu-list">
          {rows.map(({ item, depth }) => {
            const children = draft.some((row) => row.parentId === item.id);
            const named = groups.filter((group) => item.groupIds.includes(group.id));
            const pageLink = item.kind === "page" || item.kind === "parameter" ? linkLabel(item, pages) : null;
            const open = panel.endsWith(`:${item.id}`) ? panel.slice(0, panel.indexOf(":")) : "";
            return (
              <li
                key={item.id}
                className={`nav-menu-row${depth ? " is-child" : ""}${drop?.id === item.id ? ` is-${drop.place === "child" ? "nest" : drop.place}` : ""}`}
                onDragOver={(event) => {
                  if (!dragId || dragId === item.id) return;
                  event.preventDefault();
                  const label = event.currentTarget.querySelector(".nav-menu-main");
                  if (!(label instanceof HTMLElement)) return;
                  const rect = label.getBoundingClientRect();
                  const next = menuDropPlace({
                    targetId: item.id,
                    targetParentId: item.parentId,
                    dragHasChildren: draft.some((row) => row.parentId === dragId),
                    pointerX: event.clientX,
                    pointerY: event.clientY,
                    labelLeft: rect.left,
                    labelTop: rect.top,
                    labelHeight: rect.height,
                  });
                  dropRef.current = next;
                  setDrop((current) => current && current.id === next.id && current.place === next.place ? current : next);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const chosen = dropRef.current;
                  if (dragId && chosen) {
                    setDraft((current) => moveMenuItem(current, dragId, chosen));
                    if (chosen.place === "child") setClosed((current) => current.filter((id) => id !== chosen.id));
                  }
                  dropRef.current = null;
                  setDragId("");
                  setDrop(null);
                }}
              >
                <div className="nav-menu-main">
                  {children ? (
                    <button type="button" className="nav-menu-fold" aria-expanded={!closed.includes(item.id)} aria-label={closed.includes(item.id) ? "Show items" : "Hide items"} onClick={() => setClosed((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}>
                      <Caret />
                    </button>
                  ) : <span className="nav-menu-fold" />}
                  <span
                    className="nav-menu-handle"
                    draggable
                    aria-label={`Drag ${item.label || "menu item"}`}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", item.id);
                      event.dataTransfer.effectAllowed = "move";
                      setDragId(item.id);
                    }}
                    onDragEnd={() => { dropRef.current = null; setDragId(""); setDrop(null); }}
                  >
                    <Grip />
                  </span>
                  {item.iconId && item.iconSide !== "right" ? <span className="nav-menu-item-icon"><MenuIcon id={item.iconId} mark={item.label} /></span> : null}
                  <input id={`nav-label-${item.id}`} aria-label="Label" value={item.label} placeholder="Menu label" onChange={(event) => change(item.id, { label: event.target.value })} />
                  {item.iconId && item.iconSide === "right" ? <span className="nav-menu-item-icon"><MenuIcon id={item.iconId} mark={item.label} /></span> : null}
                  {named.map((group) => <span className="group-mark" key={group.id}>{group.name}</span>)}
                  <div className="nav-menu-choices">
                    <div className="nav-menu-pop nav-menu-type">
                      <ChoiceButton label="Type" value={linkSummary(item, pages)} marks={pageLink} open={open === "type"} onClick={() => { setIconFor(""); setPanel(open === "type" ? "" : `type:${item.id}`); setLinkQuery(""); }} />
                      {open === "type" ? (
                        <TypeMenu item={item} pages={pages} query={linkQuery} onQuery={setLinkQuery} onReplace={(kind) => replaceKind(item, kind)} onChange={(patch) => change(item.id, patch)} />
                      ) : null}
                    </div>
                    <div className="nav-menu-pop">
                      <ChoiceButton label="Icon" value={iconSummary(item)} open={iconFor === item.id} onClick={() => { setPanel(""); setIconFor(item.id); }} />
                    </div>
                    <div className="nav-menu-pop">
                      <LaunchButton label="Actions" open={open === "actions"} onClick={() => { setIconFor(""); setPanel(open === "actions" ? "" : `actions:${item.id}`); }} />
                      {open === "actions" ? (
                        <ActionsMenu item={item} onClose={() => setPanel("")} onAddChild={() => addChild(item)} onAddBelow={() => addBelow(item)} onClone={() => cloneItem(item)} onChange={(patch) => change(item.id, patch)} onLeave={leave} />
                      ) : null}
                    </div>
                    <div className="nav-menu-pop">
                      <LaunchButton label="Access" open={open === "access"} onClick={() => { setIconFor(""); setPanel(open === "access" ? "" : `access:${item.id}`); }} />
                      {open === "access" ? <AccessMenu item={item} groups={groups} onClose={() => setPanel("")} onChange={(patch) => change(item.id, patch)} /> : null}
                    </div>
                  </div>
                  <TableIcon kind="delete" label={`Delete ${item.label || "menu item"}`} onClick={() => { setPendingDelete(item.id); setPanel(""); }} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="muted">This menu has no items yet.</p>}
      <button type="button" className="nav-menu-add" onClick={addItem}>+ Add menu item</button>
      {iconItem ? (
        <IconDialog
          iconId={iconItem.iconId}
          iconSide={iconItem.iconSide}
          iconOnly={iconItem.iconOnly}
          onClose={() => setIconFor("")}
          onSave={(next) => change(iconItem.id, next)}
        />
      ) : null}
      {removing ? (
        <EditorDialog title="Delete menu item" onClose={() => setPendingDelete("")}>
          <p>Delete {removing.label || "this menu item"}?{draft.some((row) => row.parentId === removing.id) ? " The items under it come off too." : ""} This stays until you save.</p>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={() => setPendingDelete("")}>Cancel</button>
            <button type="button" className="dialog-primary" onClick={() => removeItem(removing.id)}>Delete</button>
          </p>
        </EditorDialog>
      ) : null}
      {pending ? (
        <ConfirmModal
          title={pending.message}
          confirmLabel={pending.confirmLabel}
          danger={pending.danger}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const run = pending.run;
            setPending(null);
            run();
          }}
        />
      ) : null}
    </div>
  );
}

const REPLACEMENTS: Array<[Draft["kind"], string]> = [
  ["none", "Item without link"],
  ["page", "Page link"],
  ["parameter", "Page link with URL parameter"],
  ["url", "URL link"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["search", "Search"],
];

function LaunchButton({ label, open, onClick }: { label: string; open: boolean; onClick: () => void }) {
  return (
    <button type="button" className="nav-menu-actions nav-menu-launch" aria-haspopup="dialog" aria-expanded={open} onClick={onClick}>
      {label}
    </button>
  );
}

function ChoiceButton({ label, value, marks, open, onClick }: { label: string; value: string; marks?: { deleted: boolean; draft: boolean } | null; open: boolean; onClick: () => void }) {
  return (
    <button type="button" className="nav-menu-actions" aria-expanded={open} onClick={onClick}>
      <span>{label}</span>
      {value ? (
        <span className="nav-menu-choice-value">
          {marks?.deleted ? <span className="nav-menu-deleted">Deleted</span> : null}
          {marks?.draft ? <span className="nav-menu-draft">Unpublished</span> : null}
          {value}
        </span>
      ) : <span className="nav-menu-choice-value" />}
      <Caret />
    </button>
  );
}

function ActionsMenu({
  item,
  onClose,
  onAddChild,
  onAddBelow,
  onClone,
  onChange,
  onLeave,
}: {
  item: Draft;
  onClose: () => void;
  onAddChild: () => void;
  onAddBelow: () => void;
  onClone: () => void;
  onChange: (patch: Partial<Draft>) => void;
  onLeave: (event: ReactMouseEvent<HTMLAnchorElement>) => void;
}) {
  const pageEditor = (item.kind === "page" || item.kind === "parameter") && item.pageId ? `/admin/pages/${item.pageId}` : "";
  return (
    <EditorDialog title={item.label ? `Actions for ${item.label}` : "Actions"} onClose={onClose}>
      <div className="nav-menu-modal-list">
        <button type="button" onClick={onAddChild} disabled={Boolean(item.parentId)}>Add child item below</button>
        <button type="button" onClick={onAddBelow}>Add item below</button>
        <button type="button" onClick={onClone}>Clone item</button>
        {pageEditor ? <a href={pageEditor} onClick={onLeave}>Open in editor</a> : null}
        {item.kind === "none" ? null : (
          <label className="nav-menu-check">
            <input type="checkbox" checked={item.newWindow} onChange={(event) => onChange({ newWindow: event.target.checked })} />
            Open link in new window
          </label>
        )}
      </div>
      <p className="actions">
        <button type="button" className="dialog-primary" onClick={onClose}>Done</button>
      </p>
    </EditorDialog>
  );
}

function TypeMenu({
  item,
  pages,
  query,
  onQuery,
  onReplace,
  onChange,
}: {
  item: Draft;
  pages: PageChoice[];
  query: string;
  onQuery: (value: string) => void;
  onReplace: (kind: Draft["kind"]) => void;
  onChange: (patch: Partial<Draft>) => void;
}) {
  const needle = query.trim().toLowerCase();
  const matches = pages.filter((page) => page.status !== "archived" && (page.title.toLowerCase().includes(needle) || page.path.toLowerCase().includes(needle)));
  const typed = item.kind === "url" || item.kind === "email" || item.kind === "phone";
  return (
    <div className="nav-menu-popover nav-menu-links">
      {REPLACEMENTS.map(([kind, label]) => (
        <button type="button" key={kind} aria-current={item.kind === kind ? "true" : undefined} onClick={() => onReplace(kind)}>{label}</button>
      ))}
      {typed ? (
        <input
          aria-label={item.kind === "email" ? "Email" : item.kind === "phone" ? "Phone" : "Web address"}
          value={item.destination}
          placeholder={item.kind === "email" ? "name@example.com" : item.kind === "phone" ? "208-555-0100" : "https:// or /path"}
          onChange={(event) => onChange({ destination: event.target.value })}
        />
      ) : null}
      {item.kind === "page" || item.kind === "parameter" ? (
        <div className="nav-menu-page-list">
          {item.kind === "parameter" ? (
            <>
              <label htmlFor={`nav-param-${item.id}`}>URL parameter</label>
              <input id={`nav-param-${item.id}`} value={item.destination} placeholder="ref=menu" onChange={(event) => onChange({ destination: event.target.value.replace(/^\?/, "") })} />
            </>
          ) : null}
          <input aria-label="Search pages" placeholder="Search pages" value={query} onChange={(event) => onQuery(event.target.value)} />
          <ul>
            {matches.map((page) => (
              <li key={page.id}>
                <button type="button" className="nav-menu-page" aria-current={item.pageId === page.id ? "true" : undefined} onClick={() => onChange({ pageId: page.id, pageTitle: page.title })}>
                  <span className="nav-menu-page-title">{page.title}{page.status === "published" ? null : <span className="nav-menu-draft">Unpublished</span>}</span>
                  <span className="nav-menu-page-path">{page.path}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function AccessMenu({ item, groups, onClose, onChange }: { item: Draft; groups: Array<{ id: string; name: string }>; onClose: () => void; onChange: (patch: Partial<Draft>) => void }) {
  return (
    <EditorDialog title={item.label ? `Access for ${item.label}` : "Access"} onClose={onClose}>
      <div className="nav-menu-modal-list">
        {groups.map((group) => (
          <label className="nav-menu-check" key={group.id}>
            <input
              type="checkbox"
              checked={item.groupIds.includes(group.id)}
              onChange={(event) => onChange({ groupIds: event.target.checked ? [...item.groupIds, group.id] : item.groupIds.filter((id) => id !== group.id) })}
            /> {group.name}
          </label>
        ))}
      </div>
      <p className="muted">Leave these unchecked and the item is for everyone.</p>
      <p className="actions">
        <button type="button" className="dialog-primary" onClick={onClose}>Done</button>
      </p>
    </EditorDialog>
  );
}

function iconLabel(id: string) {
  if (!id) return "None";
  if (id.startsWith("file:")) return "Image";
  return BUTTON_ICONS.find((icon) => icon.id === id)?.label || id.replace(/-/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function iconSummary(item: Draft) {
  const name = iconLabel(item.iconId);
  if (!item.iconId) return name;
  if (item.iconOnly) return `${name}, replaces text`;
  return item.iconSide === "right" ? `${name}, right` : `${name}, left`;
}

function Caret() {
  return <span className="nav-menu-caret" aria-hidden="true" />;
}

function Grip() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path fill="currentColor" d="M4 2h2v2H4zm4 0h2v2H8zM4 6h2v2H4zm4 0h2v2H8zM4 10h2v2H4zm4 0h2v2H8z" />
    </svg>
  );
}

function linkLabel(item: Draft, pages: PageChoice[]) {
  if (item.kind === "page" || item.kind === "parameter") {
    const page = pages.find((choice) => choice.id === item.pageId);
    if (page) return { deleted: false, draft: page.status !== "published", text: page.title };
    if (item.pageId) return { deleted: true, draft: false, text: item.pageTitle || "Page" };
    return { deleted: false, draft: false, text: "Choose a page" };
  }
  return { deleted: false, draft: false, text: "No link" };
}

function linkSummary(item: Draft, pages: PageChoice[]) {
  if (item.kind === "page" || item.kind === "parameter") return linkLabel(item, pages).text;
  if (item.kind === "url" || item.kind === "email" || item.kind === "phone") return item.destination || REPLACEMENTS.find(([kind]) => kind === item.kind)?.[1] || "";
  if (item.kind === "search") return "Search";
  return "No link";
}

function blankDraft(id: string, parentId: string): Draft {
  return { id, label: "", kind: "none", pageId: "", destination: "", parentId, iconId: "", iconOnly: false, iconSide: "left", newWindow: false, groupIds: [], pageTitle: "" };
}

function placeAfter(items: Draft[], afterId: string) {
  const index = items.findIndex((item) => item.id === afterId);
  if (index < 0) return items.length;
  let at = index + 1;
  if (!items[index].parentId) {
    while (at < items.length && items[at].parentId === items[index].id) at += 1;
  }
  return at;
}

function visibleRows(items: Draft[], closed: string[]) {
  const rows: Array<{ item: Draft; depth: number }> = [];
  for (const item of items) {
    if (item.parentId) continue;
    rows.push({ item, depth: 0 });
    if (closed.includes(item.id)) continue;
    for (const child of items) {
      if (child.parentId === item.id) rows.push({ item: child, depth: 1 });
    }
  }
  return rows;
}

function stored(item: Draft): MenuDraftItem {
  return {
    id: item.id,
    label: item.label,
    kind: item.kind,
    pageId: item.pageId,
    destination: item.destination,
    parentId: item.parentId,
    iconId: item.iconId,
    iconOnly: item.iconOnly,
    iconSide: item.iconSide === "right" ? "right" : "left",
    newWindow: item.newWindow,
    groupIds: item.groupIds,
  };
}

function snapshot(items: Draft[]) {
  return JSON.stringify(items.map((item) => ({ ...stored(item), groupIds: [...item.groupIds].sort() })));
}
