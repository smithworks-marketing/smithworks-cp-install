"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { saveDashboardAudienceAction, saveDashboardDraftAction, publishDashboardAction } from "@/app/admin/dashboards/actions";
import { DashboardPageFrame } from "@/components/DashboardPageFrame";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { BorderFields, BoxFields, PaintFields } from "@/components/HeroEditor";
import { IconDialog, MenuIcon } from "@/components/IconDialog";
import { FitPages } from "@/components/FitPages";
import { NoticeRows } from "@/components/NoticeRows";
import { PanelTips } from "@/components/PanelTips";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { Group, openModuleGroup } from "@/components/ModuleGroup";
import { Repeater } from "@/components/Repeater";
import { ConfirmControl } from "@/components/ConfirmModal";
import { TableIcon } from "@/components/TableIcon";
import { AnalyticsChart, AnalyticsTable, PeriodMarks } from "@/components/AnalyticsView";
import { analyticsChoice, analyticsColumnChoices, analyticsMetricLabel, analyticsMetrics, analyticsStageNote, analyticsTable, analyticsVisual, defaultAnalyticsColumns, fillVisitDays } from "@/lib/analytics-panel";
import { announcementEmpty, noticeSlice } from "@/lib/announcements";
import { cleanHtml } from "@/lib/html";
import { LETTER_ICON, moduleLabel, panelDefaults, panelLabel, PANEL_HEIGHTS, PANEL_SPANS, type DashboardDoc, type DashboardPanel, type LinkItem, type PanelType } from "@/lib/dashboard-layout";
import { PAGE_WIDTH_HELP, PAGE_WIDTHS, type DashboardPage } from "@/lib/dashboard-page";
import type { AnalyticsSample, StudioNotice } from "@/lib/dashboard-view";
import { CONTENT_MODULES, type ContentModule } from "@/lib/page-instances";

type Choice = { id: string; label: string };
type CatalogItem = { key: string; title: string; type: PanelType; settings: DashboardPanel };

export function DashboardStudio({
  id,
  title,
  personalizable,
  companyId,
  organizations,
  groups,
  chosenGroups,
  templates,
  pages,
  tables,
  files,
  contentTypes,
  doc,
  catalog,
  moduleDefaults,
  live,
  radius,
  borderColor,
  cardColor,
  containerWidths,
  libraryFiles,
  libraryFolders,
  canDelete,
  swatches,
  defaultFontSize,
  notices = [],
  analytics = null,
  primary = "",
  success = "",
  fieldStyle = {},
  modules = CONTENT_MODULES,
}: {
  id: string;
  title: string;
  personalizable: boolean;
  companyId: string | null;
  organizations: Choice[];
  groups: Choice[];
  chosenGroups: string[];
  templates: Choice[];
  pages: Choice[];
  tables: Choice[];
  files: Choice[];
  contentTypes: string[];
  doc: DashboardDoc;
  catalog: CatalogItem[];
  moduleDefaults: Partial<Record<ContentModule, Record<string, unknown>>>;
  live: boolean;
  radius: string;
  borderColor: string;
  cardColor: string;
  containerWidths: { default: string; small: string; large: string };
  libraryFiles: LibraryFile[];
  libraryFolders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  notices?: StudioNotice[];
  analytics?: AnalyticsSample | null;
  primary?: string;
  success?: string;
  fieldStyle?: Record<string, string>;
  modules?: readonly ContentModule[];
}) {
  const [panels, setPanels] = useState(doc.panels);
  const [page, setPage] = useState(doc.page);
  const [name, setName] = useState(title);
  const [selected, setSelected] = useState(panels[0]?.id || "");
  const [adding, setAdding] = useState(catalog[0]?.key || "text");
  const [addingModule, setAddingModule] = useState<ContentModule>("hero");
  const [dragIndex, setDragIndex] = useState(-1);
  const [overIndex, setOverIndex] = useState(-1);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [section, setSection] = useState<"content" | "layout" | "style" | "access">("content");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const settingsRef = useRef<HTMLDivElement>(null);
  const skipScroll = useRef(true);
  const saved = useRef(`${title}\n${JSON.stringify(doc)}`);
  const current = panels.find((panel) => panel.id === selected) || null;
  const json = JSON.stringify({ v: 1, panels, page });
  const dirty = `${name}\n${json}` !== saved.current;

  function update(panelId: string, patch: Partial<DashboardPanel>) {
    setPanels((list) => list.map((panel) => panel.id === panelId ? { ...panel, ...patch } : panel));
  }

  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from === to) return;
    setPanels((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function openPanel(panelId: string) {
    setSection("content");
    setSelected(panelId);
    const panel = panels.find((item) => item.id === panelId);
    if (!panel) return;
    const ids = panelSettingGroups(panel).split(",");
    window.setTimeout(() => ids.forEach(openModuleGroup), 0);
  }

  function place(panel: DashboardPanel) {
    setPanels((list) => [...list, panel]);
    setSection("content");
    setSelected(panel.id);
  }

  function addPanel() {
    const item = catalog.find((entry) => entry.key === adding);
    const base = item?.settings || panelDefaults((adding as PanelType) || "text", adding);
    place({ ...base, id: crypto.randomUUID(), kind: "panel", module: "", sourceKey: item?.key || base.type, settings: {} });
  }

  function addModule() {
    const panel = panelDefaults("text", crypto.randomUUID());
    panel.kind = "module";
    panel.module = addingModule;
    panel.sourceKey = addingModule;
    panel.heading = moduleLabel(addingModule);
    panel.span = 12;
    panel.height = "medium";
    panel.settings = moduleDefaults[addingModule] || {};
    place(panel);
  }

  function resizeBy(next: number) {
    const width = Math.min(650, Math.max(360, next));
    sideDrag.current = width;
    setSideWidth(width);
  }

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const start = sideDrag.current;
    function move(ev: PointerEvent) { resizeBy(start + ev.clientX - startX); }
    function stop() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
  }

  const settingGroups = current ? panelSettingGroups(current) : "";
  useEffect(() => {
    if (!settingGroups) return;
    const ids = settingGroups.split(",");
    const timer = window.setTimeout(() => ids.forEach(openModuleGroup), 0);
    return () => window.clearTimeout(timer);
  }, [settingGroups]);

  useEffect(() => {
    if (skipScroll.current) {
      skipScroll.current = false;
      return;
    }
    settingsRef.current?.scrollIntoView({ block: "start" });
  }, [selected]);

  function startCardResize(event: ReactPointerEvent<HTMLElement>, panel: DashboardPanel) {
    event.preventDefault();
    event.stopPropagation();
    setSelected(panel.id);
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startY = event.clientY;
    const startSpan = Math.max(0, PANEL_SPANS.indexOf(panel.span));
    const startHeight = Math.max(0, PANEL_HEIGHTS.indexOf(panel.height));
    function movePointer(ev: PointerEvent) {
      const span = PANEL_SPANS[clamp(startSpan + Math.round((ev.clientX - startX) / 72), PANEL_SPANS.length - 1)];
      const height = PANEL_HEIGHTS[clamp(startHeight + Math.round((ev.clientY - startY) / 56), PANEL_HEIGHTS.length - 1)];
      update(panel.id, { span, height });
    }
    function stop() {
      handle.removeEventListener("pointermove", movePointer);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", movePointer);
    handle.addEventListener("pointerup", stop);
  }

  const frameWidth = size === "xl" ? "100%" : PREVIEW_WIDTH[size];
  const frameStyle = { width: frameWidth, "--border_radius": radius, "--borders": borderColor, "--card_bg": cardColor, "--primary": primary, "--success": success, "--default": containerWidths.default, "--small": containerWidths.small, "--large": containerWidths.large, ...fieldStyle } as CSSProperties;
  return (
    <div className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <aside className="editor-side">
        <div className="page-subtabs" role="tablist" aria-label="Dashboard">
          <button type="button" role="tab" aria-selected={section === "content"} onClick={() => setSection("content")}>Content</button>
          <button type="button" role="tab" aria-selected={section === "layout"} onClick={() => setSection("layout")}>Layout</button>
          <button type="button" role="tab" aria-selected={section === "style"} onClick={() => setSection("style")}>Style</button>
          <button type="button" role="tab" aria-selected={section === "access"} onClick={() => setSection("access")}>Access</button>
        </div>
        <form action={saveDashboardAudienceAction} className="dashboard-audience" hidden={section !== "access"}>
          <input type="hidden" name="id" value={id} />
          <label htmlFor="dashboard-audience">Organization <FieldHelp label="Organization" text="Every organization uses this when one organization does not have its own. A named organization sees this dashboard instead." /></label>
          <select id="dashboard-audience" name="companyId" defaultValue={companyId || ""}>
            <option value="">Every organization</option>
            {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.label}</option>)}
          </select>
          <fieldset>
            <legend>Teams <FieldHelp label="Teams" text="Leave these clear and the whole organization can open it. Check a team and that team sees this dashboard instead." /></legend>
            {groups.map((group) => (
              <label key={group.id}><input type="checkbox" name="groupId" value={group.id} defaultChecked={chosenGroups.includes(group.id)} /> {group.label}</label>
            ))}
          </fieldset>
          <label><input type="checkbox" name="personalizable" defaultChecked={personalizable} /> Allow users to rearrange panels <FieldHelp label="Rearrange" text="On lets a person whose role includes arranging dashboards move panels on this dashboard. Off keeps it fixed." /></label>
          <p className="actions"><button type="submit">Save access</button></p>
        </form>
        <form id="dashboard-draft" action={saveDashboardDraftAction} className="dashboard-editor" hidden={section === "access"}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="doc" value={json} />
          <div hidden={section !== "content"}>
          <label htmlFor="dashboard-title">Name</label>
          <input id="dashboard-title" name="title" value={name} onChange={(event) => setName(event.target.value)} required />
          {current ? (
            <div ref={settingsRef}>
              <p className="editor-crumb">
                <button type="button" onClick={() => setSelected("")}>Panels</button>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{current.kind === "module" && current.module ? moduleLabel(current.module) : current.heading || panelLabel(current.type)}</span>
              </p>
              <PanelSettings panel={current} pages={pages} templates={templates} tables={tables} files={files} contentTypes={contentTypes} libraryFiles={libraryFiles} libraryFolders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={(patch) => update(current.id, patch)} />
            </div>
          ) : (
          <>
          <ul className="module-list">
            {panels.map((panel, index) => (
              <li key={panel.id} onDragOver={(event) => event.preventDefault()} onDrop={() => { move(dragIndex, index); setDragIndex(-1); }}>
                <span className="nav-menu-handle" draggable aria-label={`Drag ${panel.heading || panelLabel(panel.type)}`} onDragStart={() => setDragIndex(index)} onDragEnd={() => setDragIndex(-1)}>
                  <Grip />
                </span>
                <button type="button" className="module-pick" onClick={() => openPanel(panel.id)}>{panel.kind === "module" && panel.module ? moduleLabel(panel.module) : panel.heading || panelLabel(panel.type)}</button>
                <ConfirmControl question={`Remove ${panel.heading || panelLabel(panel.type)}?`} confirmLabel="Remove" danger onConfirm={() => { setPanels((list) => list.filter((item) => item.id !== panel.id)); if (selected === panel.id) setSelected(""); }} trigger={(open) => <TableIcon kind="delete" label={`Remove ${panel.heading || panelLabel(panel.type)}`} onClick={open} />} />
              </li>
            ))}
          </ul>
          <div className="module-add">
            <p className="label-row">
              <label htmlFor="add-panel">Add a panel</label>
              <FieldHelp label="Add a panel" text="Pick a panel from the Panels page. A new custom panel is created there, then it shows in this list." />
            </p>
            <div className="module-add-row">
              <select id="add-panel" value={adding} onChange={(event) => setAdding(event.target.value)}>
                {catalog.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
              </select>
              <button type="button" className="table-icon" aria-label="Add panel" onClick={addPanel}>
                <AddMark />
                <span className="table-icon-tip" role="tooltip">Add</span>
              </button>
            </div>
          </div>
          <div className="module-add">
            <p className="label-row">
              <label htmlFor="add-module">Add a module</label>
              <FieldHelp label="Add a module" text="Adds a copy of that module's site default. The Modules page is where the default is set. This dashboard keeps its own copy." />
            </p>
            <div className="module-add-row">
              <select id="add-module" value={addingModule} onChange={(event) => setAddingModule(event.target.value as ContentModule)}>
                {modules.map((module) => <option key={module} value={module}>{moduleLabel(module)}</option>)}
              </select>
              <button type="button" className="table-icon" aria-label="Add module" onClick={addModule}>
                <AddMark />
                <span className="table-icon-tip" role="tooltip">Add</span>
              </button>
            </div>
          </div>
          </>
          )}
          </div>
          <div hidden={section !== "layout"}><PageFrameFields page={page} onChange={setPage} mode="layout" /></div>
          <div hidden={section !== "style"}><PageFrameFields page={page} onChange={setPage} mode="style" /></div>
        </form>
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <div className="dashboard-frame" style={frameStyle}>
            <DashboardPageFrame page={page}>
            <div className="dashboard-board">
              <div className="dashboard-grid">
                {panels.map((panel, index) => {
                  const title = panel.kind === "module" && panel.module ? moduleLabel(panel.module) : panel.heading || panelLabel(panel.type);
                  const measured = panel.type === "analytics-table" || panel.type === "chart";
                  return (
                    <article
                      key={panel.id}
                      className={`dashboard-panel dashboard-stage-panel${panel.id === selected ? " is-selected" : ""}${dragIndex === index ? " is-dragging" : ""}${overIndex === index && dragIndex !== index ? " is-over" : ""}`}
                      data-span={panel.span}
                      data-height={panel.height}
                      onDragOver={(event) => { event.preventDefault(); setOverIndex(index); }}
                      onDrop={() => { move(dragIndex, index); setDragIndex(-1); setOverIndex(-1); }}
                      onDragLeave={() => setOverIndex((currentIndex) => currentIndex === index ? -1 : currentIndex)}
                    >
                      <span className="dashboard-card-drag" draggable aria-label={`Drag ${title}`} onDragStart={() => setDragIndex(index)} onDragEnd={() => { setDragIndex(-1); setOverIndex(-1); }}>
                        <Grip />
                      </span>
                      <button type="button" className="dashboard-card-edit" onClick={() => openPanel(panel.id)}>Edit</button>
                      <div className="dashboard-card-main" onClick={() => openPanel(panel.id)}>
                        <span className="dashboard-panel-head">
                          <strong className="dashboard-panel-title">{title}</strong>
                          {measured ? <PeriodMarks period={analyticsChoice(panel.type, panel).period} /> : null}
                        </span>
                        <div className="dashboard-panel-body">
                          <PanelStagePreview panel={panel} notices={notices} sample={analytics} pages={pages} dashboardTitle={name} />
                        </div>
                      </div>
                      <span className="dashboard-card-resize" role="separator" aria-orientation="horizontal" aria-label={`Resize ${title}`} onPointerDown={(event) => startCardResize(event, panel)}>
                        <ResizeDots />
                      </span>
                    </article>
                  );
                })}
              </div>
              {panels.length ? null : <p className="dashboard-empty">Add a panel to start this dashboard.</p>}
            </div>
            </DashboardPageFrame>
          </div>
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} />
      <p className="page-actions">
        <button type="submit" form="dashboard-draft" disabled={!dirty}>Save draft</button>
        <a className="button secondary" href={`/admin/dashboards/${id}/preview`} target="_blank" rel="noopener noreferrer">Preview draft</a>
        <button className="secondary" type="submit" form="dashboard-draft" formAction={publishDashboardAction} disabled={!dirty && live}>Publish</button>
      </p>
    </div>
  );
}

function panelSettingGroups(panel: DashboardPanel) {
  if (panel.kind === "module") return "panel-module";
  const ids = ["panel-heading-group"];
  if (panel.type === "text") ids.push("panel-text");
  if (panel.type === "links" || panel.type === "icons") ids.push("panel-links");
  if (panel.type === "page-list") ids.push("panel-pages");
  if (panel.type === "data-table") ids.push("panel-table-group");
  if (panel.type === "analytics-table" || panel.type === "chart") ids.push("panel-analytics");
  if (panel.type === "switcher") ids.push("panel-switcher");
  if (panel.type === "announcement") ids.push("panel-notices");
  return ids.join(",");
}

function PageFrameFields({ page, onChange, mode }: { page: DashboardPage; onChange: (page: DashboardPage) => void; mode: "layout" | "style" }) {
  if (mode === "layout") {
    return (
      <>
        <Group id="page-outer" title="Page outer" help="The outside box. Its width, and the space around it.">
          <BoxFields title="Page outer" widths={PAGE_WIDTHS} widthHelp={PAGE_WIDTH_HELP} value={page.outer} onChange={(outer) => onChange({ ...page, outer })} />
        </Group>
        <Group id="page-inner" title="Page inner" help="The inside box. Panels stay in columns inside this width.">
          <BoxFields title="Page inner" widths={PAGE_WIDTHS} widthHelp={PAGE_WIDTH_HELP} value={page.inner} onChange={(inner) => onChange({ ...page, inner })} />
        </Group>
      </>
    );
  }
  return (
    <>
      <Group id="page-outer-style" title="Page outer" help="The color and the line for the outside box.">
        <Group id="page-outer-color" title="Background color" nested help="A theme color, or your own. None leaves the outside clear.">
          <PaintFields label="Page outer" value={page.outerBackground} onChange={(outerBackground) => onChange({ ...page, outerBackground })} />
        </Group>
        <Group id="page-outer-border" title="Border" nested help="A solid line on the top, the bottom, or both. Off means no line.">
          <BorderFields name="Page outer" edge={page.outerBorder.edge} weight={page.outerBorder.weight} color={page.outerBorder.color} onEdge={(edge) => onChange({ ...page, outerBorder: { ...page.outerBorder, edge } })} onWeight={(weight) => onChange({ ...page, outerBorder: { ...page.outerBorder, weight } })} onColor={(color) => onChange({ ...page, outerBorder: { ...page.outerBorder, color } })} />
        </Group>
      </Group>
      <Group id="page-inner-style" title="Page inner" help="The color and the line for the inside box. The corners follow the theme.">
        <Group id="page-inner-color" title="Background color" nested help="A theme color, or your own. None leaves the inside clear.">
          <PaintFields label="Page inner" value={page.innerBackground} onChange={(innerBackground) => onChange({ ...page, innerBackground })} />
        </Group>
        <Group id="page-inner-border" title="Border" nested help="A solid line on all four sides. Set the weight above 0 to turn it on. The corners follow the theme.">
          <BorderFields name="Page inner" weight={page.innerBorder.weight} color={page.innerBorder.color} onWeight={(weight) => onChange({ ...page, innerBorder: { ...page.innerBorder, weight } })} onColor={(color) => onChange({ ...page, innerBorder: { ...page.innerBorder, color } })} />
        </Group>
      </Group>
    </>
  );
}

export function PanelSettings({
  panel,
  pages,
  templates,
  tables,
  files,
  contentTypes,
  libraryFiles,
  libraryFolders,
  canDelete,
  swatches,
  defaultFontSize,
  onChange,
}: {
  panel: DashboardPanel;
  pages: Choice[];
  templates: Choice[];
  tables: Choice[];
  files: Choice[];
  contentTypes: string[];
  libraryFiles: LibraryFile[];
  libraryFolders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  onChange: (patch: Partial<DashboardPanel>) => void;
}) {
  const [tab, setTab] = useState<"content" | "layout">("content");
  useEffect(() => { setTab("content"); }, [panel.id]);
  const moduleName = panel.kind === "module" && panel.module ? moduleLabel(panel.module) : "";
  return (
    <div className="module-shell">
      <div className="module-tabs" role="tablist" aria-label="Panel">
        <button type="button" role="tab" aria-selected={tab === "content"} onClick={() => setTab("content")}>Content</button>
        <button type="button" role="tab" aria-selected={tab === "layout"} onClick={() => setTab("layout")}>Layout</button>
      </div>
      <div className="module-body" hidden={tab !== "content"}>
        {moduleName ? (
          <Group id="panel-module" title={moduleName} help="This dashboard keeps its own copy. The Modules page sets what the next copy starts from.">
            <p>This is a copy of the module default. The next module you add uses whatever is saved on the Modules page. This copy stays on this dashboard.</p>
            <p><a href={`/admin/modules/${panel.module}`}>Open the module default</a></p>
          </Group>
        ) : (
          <>
            <Group id="panel-heading-group" title="Heading" help="The title on this panel. Leave it blank when the panel should not show a title.">
              <label htmlFor="panel-heading">Heading</label>
              <input id="panel-heading" value={panel.heading} onChange={(event) => onChange({ heading: event.target.value })} />
            </Group>
            {panel.type === "text" ? (
            <Group id="panel-text" title="Text">
              <RichTextEditor key={panel.id} name="panel-body" defaultValue={panel.body} files={libraryFiles} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={(body) => onChange({ body })} />
            </Group>
            ) : null}
            {panel.type === "links" || panel.type === "icons" ? (
              <Repeater
                id="panel-links"
                title="Links"
                help="Each row is one address. The icon uses that same address. Add an icon from the icon library or an uploaded SVG or PNG."
                addLabel="Add"
                items={panel.links}
                blank={{ label: "Link", href: "/search", fileId: "", iconId: "", iconSide: "left", iconOnly: false, iconWidth: 0, iconHeight: 0 } satisfies LinkItem}
                label={(item) => item.label || "Link"}
                onChange={(links) => onChange({ links })}
                editor={(link, update) => <LinkFields link={link} pages={pages} cards={panel.type === "icons" || panel.layout === "cards" || panel.layout === "icons"} onChange={update} />}
              />
            ) : null}
            {panel.type === "page-list" ? (
              <Group id="panel-pages" title="Pages" help="Which published pages this list shows.">
                <label htmlFor="panel-limit">How many <FieldHelp label="How many" text="The most pages this list shows. 20 is the most." /></label>
                <input id="panel-limit" type="number" min={1} max={20} value={panel.limit} onChange={(event) => onChange({ limit: Number(event.target.value) })} />
                <label htmlFor="panel-type">Content type <FieldHelp label="Content type" text="Leave this as Any until a content type distinguishes the pages. Use a template for the pages on this install." /></label>
                <select id="panel-type" value={panel.contentType} onChange={(event) => onChange({ contentType: event.target.value })}>
                  <option value="">Any</option>
                  {contentTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <label htmlFor="panel-template">Template <FieldHelp label="Template" text="Show pages made from this template. Any shows every published page the person can open." /></label>
                <select id="panel-template" value={panel.templateId} onChange={(event) => onChange({ templateId: event.target.value })}>
                  <option value="">Any</option>
                  {templates.map((template) => <option key={template.id} value={template.id}>{template.label}</option>)}
                </select>
              </Group>
            ) : null}
            {panel.type === "data-table" ? (
              <Group id="panel-table-group" title="Table" help="Rows from a table for the selected organization.">
                <label htmlFor="panel-table">Table <FieldHelp label="Table" text="Rows from this table for the selected organization. A person who cannot read the table does not see this panel." /></label>
                <select id="panel-table" value={panel.tableId} onChange={(event) => onChange({ tableId: event.target.value })}>
                  <option value="">Choose a table</option>
                  {tables.map((table) => <option key={table.id} value={table.id}>{table.label}</option>)}
                </select>
              </Group>
            ) : null}
            {panel.type === "analytics-table" || panel.type === "chart" ? (
              <AnalyticsFields panel={panel} onChange={onChange} />
            ) : null}
            {panel.type === "switcher" ? (
              <Group id="panel-switcher" title="Dashboard switcher" help="The menu lists the published dashboards this person can open. Choosing one opens it. The menu uses the theme form field.">
                <p>Set as Default shows when the open dashboard is not the one the house icon, the header logo, and the signed-in home open. It saves this dashboard for that person. Use the role home shows when they chose this one over the home for their role, and it clears that choice.</p>
              </Group>
            ) : null}
            {panel.type === "announcement" ? (
              <Group id="panel-notices" title="Notices" help="Unread shows notices this person has not opened. Read shows the ones they have opened. All shows both, with unread ones first, and keeps a notice after it ends.">
                <label htmlFor="panel-notices-show">Show <FieldHelp label="Show" text="Unread and read follow this person. All keeps a notice after it ends. Closing the notice at the top of a page hides it until the next day and leaves it unread." /></label>
                <select id="panel-notices-show" value={panel.noticeMode} onChange={(event) => onChange({ noticeMode: event.target.value === "unread" || event.target.value === "read" ? event.target.value : "all" })}>
                  <option value="unread">Unread</option>
                  <option value="read">Read</option>
                  <option value="all">All</option>
                </select>
              </Group>
            ) : null}
          </>
        )}
      </div>
      <div className="module-body" hidden={tab !== "layout"}>
        {panel.type === "links" || panel.type === "icons" ? (
          <Group id="panel-link-arrangement" title="Arrangement" help="Cards puts the icon above the words in a small card. List puts the icon on the same line as the words. Choosing one does not change the panel size.">
            <label htmlFor="panel-link-layout">Arrangement</label>
            <select id="panel-link-layout" value={panel.type === "icons" || panel.layout === "cards" || panel.layout === "icons" ? "cards" : "list"} onChange={(event) => onChange({ layout: event.target.value === "cards" ? "cards" : "list", type: "links" })}>
              <option value="list">List</option>
              <option value="cards">Cards</option>
            </select>
          </Group>
        ) : null}
        {panel.type === "page-list" || panel.type === "data-table" ? (
          <Group id="panel-arrangement-group" title="Arrangement" help={panel.type === "page-list" ? "List is a vertical list. Cards is a row of tiles." : "Table shows the columns. List puts each row on one line."}>
            <label htmlFor="panel-arrangement">Arrangement</label>
            {panel.type === "page-list" ? (
              <select id="panel-arrangement" value={panel.layout === "cards" ? "cards" : "list"} onChange={(event) => onChange({ layout: event.target.value === "cards" ? "cards" : "list" })}>
                <option value="list">List</option>
                <option value="cards">Cards</option>
              </select>
            ) : (
              <select id="panel-arrangement" value={panel.layout === "list" ? "list" : "table"} onChange={(event) => onChange({ layout: event.target.value === "list" ? "list" : "table" })}>
                <option value="table">Table</option>
                <option value="list">List</option>
              </select>
            )}
          </Group>
        ) : null}
        <Group id="panel-size" title="Size" help="How wide and tall this panel is. The corner of the card on the stage changes the same settings.">
          <label htmlFor="panel-span">Width <FieldHelp label="Width" text="How many columns this uses on a wide screen. Drag the corner of the card to change it on the stage. A phone stacks every panel." /></label>
          <select id="panel-span" value={panel.span} onChange={(event) => onChange({ span: Number(event.target.value) as DashboardPanel["span"] })}>
            {PANEL_SPANS.map((span) => <option key={span} value={span}>{span} columns</option>)}
          </select>
          <label htmlFor="panel-height">Height <FieldHelp label="Height" text="Short, medium, or tall. Drag the corner of the card down or up to change it. The panel stays that height. Extra rows move to another page. The dot for this page uses the success color." /></label>
          <select id="panel-height" value={panel.height} onChange={(event) => onChange({ height: event.target.value as DashboardPanel["height"] })}>
            {PANEL_HEIGHTS.map((height) => <option key={height} value={height}>{height[0].toUpperCase()}{height.slice(1)}</option>)}
          </select>
        </Group>
        <Group id="panel-options" title="Panel options" startClosed help="A person who can arrange this dashboard cannot hide a panel that stays visible.">
          <label><input type="checkbox" checked={panel.essential} onChange={(event) => onChange({ essential: event.target.checked })} /> Keep visible</label>
        </Group>
      </div>
    </div>
  );
}

export function PanelStagePreview({ panel, notices = [], sample = null, pages = [], dashboardTitle = "" }: { panel: DashboardPanel; notices?: StudioNotice[]; sample?: AnalyticsSample | null; pages?: Choice[]; dashboardTitle?: string }) {
  if (panel.kind === "module") return <span className="dashboard-card-note">Module</span>;
  if (panel.type === "text") {
    const note = panel.body.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    if (!note) return <span className="dashboard-card-note">Text</span>;
    if (panel.body.includes("<")) return <div className="dashboard-text" dangerouslySetInnerHTML={{ __html: cleanHtml(panel.body) }} />;
    return <div className="dashboard-text">{panel.body.split(/\n{2,}/).map((part, index) => <p key={index}>{part}</p>)}</div>;
  }
  if (panel.type === "links" || panel.type === "icons") return <LinkStagePreview panel={panel} />;
  if (panel.type === "announcement") return <AnnouncementStage notices={notices} mode={panel.noticeMode} limit={panel.limit} />;
  if (panel.type === "page-list" && panel.layout !== "cards") {
    const shown = pages.slice(0, panel.limit || pages.length);
    if (!shown.length) return <span className="dashboard-card-note">Published pages</span>;
    return <FitPages label="Pages" listClass="dashboard-links" items={shown.map((page) => <li key={page.id}>{page.label}</li>)} />;
  }
  if (panel.type === "page-list") return <span className="dashboard-card-note">Published pages</span>;
  if (panel.type === "switcher") {
    const title = dashboardTitle || "Dashboard";
    return (
      <div className="dashboard-switcher">
        <select className="form-select" aria-label="Dashboards" value={title} onMouseDown={(event) => event.preventDefault()} onChange={() => {}}>
          <option value={title}>{title}</option>
        </select>
      </div>
    );
  }
  if (panel.type === "analytics-table" || panel.type === "chart") return <AnalyticsStage panel={panel} sample={sample} />;
  return <span className="dashboard-card-note">{panelLabel(panel.type)}</span>;
}

function AnalyticsStage({ panel, sample }: { panel: DashboardPanel; sample: AnalyticsSample | null }) {
  const choice = analyticsChoice(panel.type, panel);
  if (!sample) return <span className="dashboard-card-note">{analyticsStageNote(choice)}</span>;
  const visits = sample.visits[choice.period];
  const series = choice.metric === "daily" ? fillVisitDays(sample.stamps, sample.zone, choice.period) : [];
  if (panel.type === "analytics-table") {
    const table = analyticsTable(choice, visits, sample.emails, panel.limit);
    return <div className="analytics-stage"><AnalyticsTable columns={table.columns} records={table.records} empty={table.empty} /></div>;
  }
  const chart = analyticsVisual(choice, visits, sample.emails, series, panel.limit);
  return <div className="analytics-stage"><AnalyticsChart chart={chart} empty={chart.empty} /></div>;
}

function AnalyticsFields({ panel, onChange }: { panel: DashboardPanel; onChange: (patch: Partial<DashboardPanel>) => void }) {
  const kind = panel.type === "chart" ? "chart" : "analytics-table";
  const metrics = analyticsMetrics(kind, panel.report);
  const columns = analyticsColumnChoices(panel.metric);
  const counted = panel.metric !== "summary" && panel.metric !== "daily";
  return (
    <Group id="panel-analytics" title={kind === "chart" ? "Chart" : "Analytics table"} help="Site visits and Email use the same numbers as those reports. Someone who cannot open the report does not see this panel.">
      <label htmlFor="panel-report">Report</label>
      <select id="panel-report" value={panel.report} onChange={(event) => {
        const report = event.target.value === "email" ? "email" : "visits";
        const metric = analyticsMetrics(kind, report)[0];
        onChange({ report, metric, columns: defaultAnalyticsColumns(metric) });
      }}>
        <option value="visits">Site visits</option>
        <option value="email">Email</option>
      </select>
      <label htmlFor="panel-metric">Show</label>
      <select id="panel-metric" value={panel.metric} onChange={(event) => {
        const metric = event.target.value;
        onChange({ metric, columns: defaultAnalyticsColumns(metric) });
      }}>
        {metrics.map((metric) => <option key={metric} value={metric}>{panel.report === "email" && metric === "emails" && kind === "chart" ? "Open rate" : analyticsMetricLabel(metric)}</option>)}
      </select>
      <label htmlFor="panel-period">Period <FieldHelp label="Period" text="The period this panel opens on. On the dashboard, each panel has 7 days, 28 days, and 90 days. Choosing one does not change the others." /></label>
      <select id="panel-period" value={panel.period} onChange={(event) => onChange({ period: event.target.value === "7" ? 7 : event.target.value === "90" ? 90 : 28 })}>
        <option value={7}>7 days</option>
        <option value={28}>28 days</option>
        <option value={90}>90 days</option>
      </select>
      {counted ? (
        <>
          <label htmlFor="panel-analytics-limit">How many <FieldHelp label="How many" text="The most rows this panel shows. 20 is the most." /></label>
          <input id="panel-analytics-limit" type="number" min={1} max={20} value={panel.limit} onChange={(event) => onChange({ limit: Number(event.target.value) })} />
        </>
      ) : null}
      {columns.length ? (
        <fieldset>
          <legend>Columns <FieldHelp label="Columns" text="Everyone who opens this dashboard sees these columns. The name stays on." /></legend>
          {columns.map((column) => (
            <label key={column.key}>
              <input
                type="checkbox"
                checked={panel.columns.includes(column.key)}
                disabled={column.locked}
                onChange={(event) => {
                  const keys = new Set(panel.columns);
                  if (event.target.checked) keys.add(column.key);
                  else if (!column.locked) keys.delete(column.key);
                  onChange({ columns: columns.map((item) => item.key).filter((key) => keys.has(key)) });
                }}
              /> {column.label}
            </label>
          ))}
        </fieldset>
      ) : null}
    </Group>
  );
}

function AnnouncementStage({ notices, mode, limit }: { notices: StudioNotice[]; mode: DashboardPanel["noticeMode"]; limit: number }) {
  const rows = noticeSlice(notices, mode, limit);
  if (!rows.length) return <span className="dashboard-card-note">{announcementEmpty(mode)}</span>;
  return <NoticeRows preview notices={rows.map((notice) => ({ id: notice.id, title: notice.title, summary: notice.body, date: notice.date, unread: notice.unread, detail: notice.detail, buttons: notice.buttons }))} />;
}

function LinkStagePreview({ panel }: { panel: DashboardPanel }) {
  if (!panel.links.length) return <span className="dashboard-card-note">{panelLabel(panel.type)}</span>;
  const cards = panel.type === "icons" || panel.layout === "cards" || panel.layout === "icons";
  if (!cards) {
    return (
      <FitPages label="Links" listClass="dashboard-links" items={panel.links.map((link) => (
        <li key={`${link.href}-${link.label}`}>
          {link.iconId && link.iconSide !== "right" ? <SizedIcon id={link.iconId} mark={link.label} width={link.iconWidth} height={link.iconHeight} /> : null}
          {link.iconOnly && link.iconId ? <span className="visually-hidden">{link.label}</span> : link.label}
          {link.iconId && link.iconSide === "right" ? <SizedIcon id={link.iconId} mark={link.label} width={link.iconWidth} height={link.iconHeight} /> : null}
        </li>
      ))} />
    );
  }
  return (
    <div className="dashboard-link-cards">
      {panel.links.map((link) => (
        <span key={`${link.href}-${link.label}`} className={link.iconOnly ? "dashboard-link-card is-icon" : "dashboard-link-card"}>
          {link.iconId ? <SizedIcon id={link.iconId} mark={link.label} width={link.iconWidth} height={link.iconHeight} /> : null}
          {link.iconOnly && link.iconId ? <span className="visually-hidden">{link.label}</span> : <span>{link.label}</span>}
        </span>
      ))}
    </div>
  );
}

function iconBox(width: number, height: number): CSSProperties | undefined {
  if (!width && !height) return undefined;
  return { width: width || height, height: height || width };
}

function SizedIcon({ id, mark, width, height }: { id: string; mark: string; width: number; height: number }) {
  const box = iconBox(width, height);
  const style = box ? { ...box, ...(id === LETTER_ICON ? { fontSize: box.height } : {}) } : undefined;
  return <span className={box ? "dashboard-icon-sized" : undefined} style={style}><MenuIcon id={id} mark={mark} /></span>;
}

function clamp(value: number, max: number) {
  return Math.min(max, Math.max(0, value));
}

type LinkKind = "page" | "url" | "email" | "phone";

function linkKind(href: string, pages: Choice[]): LinkKind {
  if (/^mailto:/i.test(href)) return "email";
  if (/^tel:/i.test(href)) return "phone";
  if (pages.some((page) => page.id === href)) return "page";
  return "url";
}

function LinkFields({ link, pages, cards, onChange }: { link: LinkItem; pages: Choice[]; cards: boolean; onChange: (link: LinkItem) => void }) {
  const matched = pages.some((page) => page.id === link.href);
  const [kind, setKind] = useState<LinkKind>(linkKind(link.href, pages));
  const [iconOpen, setIconOpen] = useState(false);
  const [locked, setLocked] = useState(true);
  const [widthText, setWidthText] = useState(String(link.iconWidth || 32));
  const [heightText, setHeightText] = useState(String(link.iconHeight || 32));
  const ratio = useRef((link.iconWidth || 32) / (link.iconHeight || 32) || 1);
  function pixels(raw: string) {
    return raw.replace(/\D/g, "").slice(0, 3);
  }
  function keep(width: number, height: number) {
    onChange({
      ...link,
      iconWidth: width >= 8 && width <= 240 ? width : link.iconWidth,
      iconHeight: height >= 8 && height <= 240 ? height : link.iconHeight,
    });
  }
  function changeWidth(raw: string) {
    const clean = pixels(raw);
    setWidthText(clean);
    const width = Number(clean);
    if (width < 8 || width > 240) return;
    const height = locked ? Math.min(240, Math.max(8, Math.round(width / (ratio.current || 1)))) : Number(heightText);
    if (locked) setHeightText(String(height));
    keep(width, height);
  }
  function changeHeight(raw: string) {
    const clean = pixels(raw);
    setHeightText(clean);
    const height = Number(clean);
    if (height < 8 || height > 240) return;
    const width = locked ? Math.min(240, Math.max(8, Math.round(height * (ratio.current || 1)))) : Number(widthText);
    if (locked) setWidthText(String(width));
    keep(width, height);
  }
  function finishSize() {
    if (Number(widthText) < 8 || Number(widthText) > 240) setWidthText(String(link.iconWidth || 32));
    if (Number(heightText) < 8 || Number(heightText) > 240) setHeightText(String(link.iconHeight || 32));
  }
  return (
    <>
      <label htmlFor="link-label">Label</label>
      <input id="link-label" value={link.label} onChange={(event) => onChange({ ...link, label: event.target.value })} />
      <label htmlFor="link-kind">Link to <FieldHelp label="Link to" text="A page is chosen from the list. A web address, email, or phone number is typed." /></label>
      <select id="link-kind" value={kind} onChange={(event) => {
        const next = event.target.value === "page" || event.target.value === "email" || event.target.value === "phone" ? event.target.value : "url";
        setKind(next);
        if (next !== kind) onChange({ ...link, href: "" });
      }}>
        <option value="page">Page</option>
        <option value="url">Web address</option>
        <option value="email">Email</option>
        <option value="phone">Phone</option>
      </select>
      {kind === "page" ? (
        <>
          <label htmlFor="link-page">Page</label>
          <select id="link-page" value={matched ? link.href : ""} onChange={(event) => onChange({ ...link, href: event.target.value })}>
            <option value="">Choose a page</option>
            {pages.map((page) => <option key={page.id} value={page.id}>{page.label}</option>)}
          </select>
        </>
      ) : (
        <>
          <label htmlFor="link-href">{kind === "email" ? "Email" : kind === "phone" ? "Phone" : "Web address"}</label>
          <input id="link-href" type={kind === "email" ? "email" : kind === "phone" ? "tel" : "text"} value={kind === "email" ? link.href.replace(/^mailto:/i, "") : kind === "phone" ? link.href.replace(/^tel:/i, "") : link.href} placeholder={kind === "email" ? "name@example.com" : kind === "phone" ? "208-555-0100" : "/search or https://"} onChange={(event) => onChange({ ...link, href: kind === "email" ? (event.target.value.trim() ? `mailto:${event.target.value.trim()}` : "") : kind === "phone" ? (event.target.value.trim() ? `tel:${event.target.value.trim()}` : "") : event.target.value })} />
        </>
      )}
      <div className="link-icon-row">
        <div className="link-icon-col">
          <p className="label-row">
            <span>Icon</span>
            <FieldHelp label="Icon" text="Optional. Search the icon library, upload an SVG or PNG, or use the first letter of the label. The icon goes to the same address as the words." />
          </p>
          <button type="button" className="secondary link-icon-pick" onClick={() => setIconOpen(true)}>
            {link.iconId ? <MenuIcon id={link.iconId} mark={link.label} /> : <span className="link-icon-empty">No icon</span>}
            {link.iconId ? "Change icon" : "Add icon"}
          </button>
        </div>
        <div className="link-icon-size">
          <p className="label-row">
            <span>Size</span>
            <FieldHelp label="Size" text="Width and height are pixels. The lock keeps the proportions. Open the lock to set each side on its own." />
          </p>
          <div className="link-icon-metrics">
            <label>Width<input inputMode="numeric" aria-label="Width" value={widthText} onChange={(event) => changeWidth(event.target.value)} onBlur={finishSize} /></label>
            <button type="button" className="image-lock" aria-pressed={locked} aria-label="Constrain proportions" onClick={() => setLocked((current) => {
              const next = !current;
              if (next) ratio.current = (Number(widthText) || 32) / (Number(heightText) || 32) || 1;
              return next;
            })}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                {locked
                  ? <path d="M6 7.2V5.2a2 2 0 0 1 4 0v2M4.5 7.2h7v5h-7z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  : <path d="M6 7.2V5.2a2 2 0 0 1 3.8-.8M4.5 7.2h7v5h-7z" fill="none" stroke="currentColor" strokeWidth="1.4" />}
              </svg>
            </button>
            <label>Height<input inputMode="numeric" aria-label="Height" value={heightText} onChange={(event) => changeHeight(event.target.value)} onBlur={finishSize} /></label>
          </div>
        </div>
      </div>
      <label><input type="checkbox" checked={!link.iconOnly} onChange={(event) => onChange({ ...link, iconOnly: !event.target.checked })} /> Show the label <FieldHelp label="Show the label" text="Turn this off to show the icon alone. The words stay for screen readers." /></label>
      {cards ? null : (
        <>
          <label htmlFor="link-side">Icon side <FieldHelp label="Icon side" text="Where the icon sits on the list line." /></label>
          <select id="link-side" value={link.iconSide} onChange={(event) => onChange({ ...link, iconSide: event.target.value === "right" ? "right" : "left" })}>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </>
      )}
      {iconOpen ? (
        <IconDialog
          iconId={link.iconId}
          iconSide={link.iconSide}
          iconOnly={link.iconOnly}
          chooseOnly
          letter={link.label}
          onClose={() => setIconOpen(false)}
          onSave={(next) => onChange({
            ...link,
            iconId: next.iconId,
            iconSide: link.iconSide,
            iconOnly: link.iconOnly,
            fileId: next.iconId.startsWith("file:") ? next.iconId.slice(5) : "",
          })}
        />
      ) : null}
    </>
  );
}

function FieldHelp({ label, text }: { label: string; text: string }) {
  return (
    <span className="file-help is-up">
      <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
      <span className="file-help-tip" role="tooltip">{text}</span>
    </span>
  );
}

function Grip() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M5 3.2h1.4v1.4H5V3.2Zm4.6 0H11v1.4H9.6V3.2ZM5 7.3h1.4v1.4H5V7.3Zm4.6 0H11v1.4H9.6V7.3ZM5 11.4h1.4V12.8H5v-1.4Zm4.6 0H11v1.4H9.6v-1.4Z" />
    </svg>
  );
}

function ResizeDots() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="11" cy="3" r="1.15" fill="currentColor" />
      <circle cx="7" cy="7" r="1.15" fill="currentColor" />
      <circle cx="11" cy="7" r="1.15" fill="currentColor" />
      <circle cx="3" cy="11" r="1.15" fill="currentColor" />
      <circle cx="7" cy="11" r="1.15" fill="currentColor" />
      <circle cx="11" cy="11" r="1.15" fill="currentColor" />
    </svg>
  );
}

function AddMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M7.1 2h1.8v4.3H13.2v1.8H8.9V13H7.1V8.1H2.8V6.3h4.3V2Z" />
    </svg>
  );
}
