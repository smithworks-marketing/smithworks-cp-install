import Link from "next/link";
import { DashboardBoard } from "@/components/DashboardBoard";
import { DashboardPageFrame } from "@/components/DashboardPageFrame";
import { arrangeDashboardAction, canArrange } from "@/app/dashboard/actions";
import { dashboardForViewer, readPersonArrangement, viewDocument } from "@/lib/data/dashboards";
import { viewerGroupIds } from "@/lib/menu";
import { loadBoard } from "@/lib/dashboard-view";
import { enabledExtensionIds } from "@/lib/extension-state";
import { isStaffCapability } from "@/lib/data/permissions";
import { capabilities } from "@/lib/data/operations";
import type { DashboardHome as DashboardHomeName } from "@/lib/dashboard-layout";
import { personCapabilities, requirePerson } from "@/lib/session";
import { SystemPage } from "@/components/SystemPage";

export async function DashboardHome({ home, arrange, ranges }: { home: DashboardHomeName; arrange: boolean; ranges?: Record<string, 7 | 28 | 90> }) {
  const person = await requirePerson();
  const [{ caps, companyIds }, installCaps, enabled] = await Promise.all([
    personCapabilities(person.id),
    capabilities(person.id, null),
    enabledExtensionIds(),
  ]);
  const companyId = companyIds[0] || null;
  const staff = isStaffCapability(installCaps) || caps.has("people.manage") || caps.has("presets.assign");
  if (home === "staff" && !staff) return null;
  if (!enabled.has("dashboards")) {
    return (
      <SystemPage templateKey="dashboard">
        <main className="panel">
          <h1>Dashboard</h1>
          <p>Signed in as {person.name}.</p>
        </main>
      </SystemPage>
    );
  }
  const groups = [...await viewerGroupIds(person.id)];
  const record = await dashboardForViewer({ home, companyId, companyIds, groups });
  if (!record) {
    return (
      <SystemPage templateKey="dashboard">
        <main className="panel">
          <h1>Dashboard</h1>
          <p>An admin sets this home from Dashboards. Nothing is published for it yet.</p>
        </main>
      </SystemPage>
    );
  }
  const allowed = record.personalizable && await canArrange(person.id, companyId);
  const arrangement = allowed ? await readPersonArrangement(record.id, person.id) : null;
  const doc = viewDocument(record, arrangement, allowed);
  const panels = await loadBoard(doc, { personId: person.id, companyId, staff, verified: true, ranges });
  const hidden = (arrangement?.hidden || []).filter((id) => record.published.panels.some((panel) => panel.id === id && !panel.essential));
  return (
    <SystemPage templateKey="dashboard">
      <main className="dashboard-page">
        <h1 className="visually-hidden">{record.title}</h1>
        <DashboardPageFrame page={doc.page}>
        {allowed ? (
          <p className="dashboard-shell">
            {arrange ? <Link href={home === "staff" ? "/dashboard/staff" : "/dashboard"}>Done</Link> : <Link href={home === "staff" ? "/dashboard/staff?arrange=1" : "/dashboard?arrange=1"}>Arrange</Link>}
          </p>
        ) : null}
        <DashboardBoard panels={panels} arrange={allowed && arrange ? { dashboardId: record.id } : undefined} />
        {allowed && arrange ? (
          <>
            <form action={arrangeDashboardAction}>
              <input type="hidden" name="dashboardId" value={record.id} />
              <button className="secondary" type="submit" name="intent" value="restore">Restore default</button>
            </form>
            {hidden.length ? (
              <div>
                <p className="dashboard-panel-title">Hidden panels</p>
                <ul>
                  {hidden.map((id) => {
                    const panel = record.published.panels.find((item) => item.id === id);
                    return (
                      <li key={id}>
                        <form action={arrangeDashboardAction}>
                          <input type="hidden" name="dashboardId" value={record.id} />
                          <input type="hidden" name="panelId" value={id} />
                          <span>{panel?.heading || "Panel"}</span>
                          <button className="secondary" type="submit" name="intent" value="show">Show</button>
                        </form>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </>
        ) : null}
        </DashboardPageFrame>
      </main>
    </SystemPage>
  );
}

export async function personCanOpenStaffHome(personId: string) {
  const caps = await capabilities(personId, null);
  return isStaffCapability(caps);
}
