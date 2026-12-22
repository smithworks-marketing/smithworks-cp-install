"use server";

import { redirect } from "next/navigation";
import { createCustomPanel, deleteCustomPanel, getPanel, savePanel } from "@/lib/data/panels";
import { normalizeDoc } from "@/lib/dashboard-layout";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { PANEL_TYPES, type PanelType } from "@/lib/dashboard-layout";
import { requireStaff } from "@/lib/session";

async function editor() {
  const session = await requireStaff();
  if (!session.caps.has("dashboards.edit")) throw new Error("You cannot edit panels.");
  await assertExtensionEnabled("dashboards");
  return session;
}

export async function createPanelAction(form: FormData) {
  await editor();
  const requested = PANEL_TYPES.find((item) => item === String(form.get("type") || "")) || "text";
  const type = requested === "icons" ? "links" : requested;
  const id = await createCustomPanel(String(form.get("title") || "Panel"), type as PanelType);
  redirect(`/admin/panels/${id}`);
}

export async function savePanelAction(form: FormData) {
  await editor();
  const id = String(form.get("id") || "");
  const panel = await getPanel(id);
  if (!panel) redirect("/admin/panels");
  const doc = normalizeDoc({ v: 1, panels: [readSettings(form, panel.type)] });
  const settings = doc.panels[0] || panel.settings;
  await savePanel(id, String(form.get("title") || panel.title), settings);
  redirect(`/admin/panels/${id}`);
}

export async function deletePanelAction(form: FormData) {
  await editor();
  await deleteCustomPanel(String(form.get("id") || ""));
  redirect("/admin/panels");
}

function readSettings(form: FormData, type: PanelType) {
  try {
    const value = JSON.parse(String(form.get("settings") || ""));
    if (value && typeof value === "object") return { ...value, type, kind: "panel" };
  } catch {
    return { type, kind: "panel" };
  }
  return { type, kind: "panel" };
}
