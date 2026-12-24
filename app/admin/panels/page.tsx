import { createPanelAction } from "@/app/admin/panels/actions";
import { HeadingHelp } from "@/components/HeadingHelp";
import { listPanels } from "@/lib/data/panels";
import { CATALOG_PANEL_TYPES, panelLabel } from "@/lib/dashboard-layout";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

export default async function PanelsPage() {
  const { caps } = await requireStaff();
  if (!caps.has("dashboards.edit")) throw new Error("You cannot edit panels.");
  await assertExtensionEnabled("dashboards");
  const panels = await listPanels();
  return (
    <main>
      <HeadingHelp title="Panels" text="The five built-in panels are the defaults. New panel creates a custom one. A dashboard does not create a panel type." />
      <form action={createPanelAction} className="panel">
        <label htmlFor="panel-name">New panel</label>
        <input id="panel-name" name="title" placeholder="Name" required />
        <label htmlFor="panel-type">Starts from</label>
        <select id="panel-type" name="type" defaultValue="text">
          {CATALOG_PANEL_TYPES.map((type) => <option key={type} value={type}>{panelLabel(type)}</option>)}
        </select>
        <p><button type="submit">Create panel</button></p>
      </form>
      <div className="module-cards">
        {panels.map((panel) => (
          <a key={panel.id} className="module-card" href={`/admin/panels/${panel.id}`} aria-label={`Edit ${panel.title}`}>
            <span className="module-card-name">{panel.title}</span>
            <span className="module-card-stage">
              <span className="panel-card-preview">
                <strong>{panel.settings.heading || panel.title}</strong>
                <small>{panel.builtin ? "Built-in" : "Custom"} · {panelLabel(panel.type)}</small>
              </span>
            </span>
          </a>
        ))}
      </div>
    </main>
  );
}
