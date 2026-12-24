export type ModuleLayout = { id: string; name: string };

export type ModuleLayouts = {
  defaultLayout: string;
  layouts: ModuleLayout[];
};

const LAYOUT_ID = /^[a-z][a-z0-9-]*$/;

export function layoutId(value: unknown) {
  const id = String(value || "").trim();
  return LAYOUT_ID.test(id) ? id : "";
}

export function layoutList(value: unknown): ModuleLayout[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const layouts: ModuleLayout[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as { id?: unknown; name?: unknown };
    const id = layoutId(row.id);
    const name = String(row.name || "").trim().slice(0, 80);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    layouts.push({ id, name });
  }
  return layouts;
}

export function mergeModuleLayouts(core: ModuleLayouts, theme: ModuleLayouts | null): ModuleLayouts {
  const layouts = core.layouts.map((layout) => ({ ...layout }));
  for (const layout of theme?.layouts || []) {
    const index = layouts.findIndex((item) => item.id === layout.id);
    if (index >= 0) layouts[index] = layout;
    else layouts.push(layout);
  }
  const themeDefault = theme?.defaultLayout || "";
  const defaultLayout = layouts.some((layout) => layout.id === themeDefault)
    ? themeDefault
    : layouts.some((layout) => layout.id === core.defaultLayout)
      ? core.defaultLayout
      : layouts[0]?.id || "";
  return { defaultLayout, layouts };
}

export function moduleLayout(definition: ModuleLayouts, chosen: string) {
  if (definition.layouts.some((layout) => layout.id === chosen)) return chosen;
  if (definition.layouts.some((layout) => layout.id === definition.defaultLayout)) return definition.defaultLayout;
  return definition.layouts[0]?.id || "";
}

export function layoutClass(id: string) {
  return id ? `sw-layout-${id}` : "";
}
