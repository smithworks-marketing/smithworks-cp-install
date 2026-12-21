"use server";

import { redirect } from "next/navigation";
import { OperationError } from "@/lib/data/operations";
import {
  addMenuLink,
  cloneMenu,
  createMenu,
  deleteMenu,
  removeMenuLink,
  renameMenu,
  saveMenuTree,
  updateMenuLink,
  type MenuDraftItem,
} from "@/lib/menu";
import { requireStaff } from "@/lib/session";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function groups(form: FormData) {
  return form.getAll("group").map((value) => String(value));
}

function draft(form: FormData): MenuDraftItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text(form, "tree") || "[]");
  } catch {
    throw new OperationError("That menu could not be read.");
  }
  if (!Array.isArray(parsed)) throw new OperationError("That menu could not be read.");
  return parsed.map((item) => {
    const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
    return {
      id: String(row.id || ""),
      label: String(row.label || ""),
      kind: String(row.kind || ""),
      pageId: String(row.pageId || ""),
      destination: String(row.destination || ""),
      parentId: String(row.parentId || ""),
      iconId: String(row.iconId || ""),
      iconOnly: Boolean(row.iconOnly),
      iconSide: row.iconSide === "right" ? "right" : "left",
      newWindow: Boolean(row.newWindow),
      groupIds: Array.isArray(row.groupIds) ? row.groupIds.map((id) => String(id)) : [],
    };
  });
}

export async function menuAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit the menu.");
  const action = text(form, "action");
  const menuId = text(form, "menuId");
  try {
    if (action === "create") {
      const id = await createMenu(text(form, "name"), person.id);
      redirect(`/admin/menu?menu=${id}`);
    } else if (action === "rename") await renameMenu(menuId, text(form, "name"));
    else if (action === "delete") await deleteMenu(menuId);
    else if (action === "clone") {
      const id = await cloneMenu(menuId, person.id);
      redirect(`/admin/menu?menu=${id}`);
    } else if (action === "save") await saveMenuTree(menuId, draft(form));
    else if (action === "remove") await removeMenuLink(text(form, "linkId"));
    else if (action === "add" || action === "update") {
      const input = {
        menuId,
        parentId: text(form, "parentId") || null,
        kind: text(form, "kind"),
        label: text(form, "label"),
        destination: text(form, "destination"),
        pageId: text(form, "pageId") || null,
        iconId: text(form, "icon"),
        iconOnly: form.has("iconOnly"),
        weight: Number(text(form, "weight") || 0),
        groupIds: groups(form),
      };
      if (action === "add") await addMenuLink(input);
      else await updateMenuLink(text(form, "linkId"), input);
    }
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/menu?menu=${encodeURIComponent(menuId)}&error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  if (action === "delete") redirect("/admin/menu");
  redirect(`/admin/menu?menu=${encodeURIComponent(menuId)}`);
}
