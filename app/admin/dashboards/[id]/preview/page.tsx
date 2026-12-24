import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { DashboardBoard } from "@/components/DashboardBoard";
import { DashboardPageFrame } from "@/components/DashboardPageFrame";
import { HeadingHelp } from "@/components/HeadingHelp";
import { getDashboard } from "@/lib/data/dashboards";
import { activeTheme, listGroups, membershipCompanyIds } from "@/lib/data/operations";
import { viewerGroupIds } from "@/lib/menu";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { analyticsRanges } from "@/lib/analytics-panel";
import { loadBoard } from "@/lib/dashboard-view";
import { dashboardSwitcherState } from "@/lib/role-home";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

export default async function DashboardPreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { caps, companyId, person } = await requireStaff();
  if (!caps.has("dashboards.edit")) throw new Error("You cannot edit dashboards.");
  await assertExtensionEnabled("dashboards");
  const { id } = await params;
  const query = await searchParams;
  const dashboard = await getDashboard(id);
  if (!dashboard) notFound();
  const [groups, theme] = await Promise.all([listGroups(), activeTheme()]);
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeFields = themeFieldIndex(theme?.theme_key || DEFAULT_THEME_KEY);
  const themeToken = (token: string, fallback: string) => {
    const field = themeFields.get(token);
    return field ? themeValue(field, stored) : fallback;
  };
  const frameVars = { "--default": themeToken("default", "1800px"), "--small": themeToken("small", "968px"), "--large": themeToken("large", "1440px"), "--border_radius": themeToken("border_radius", "4px"), "--borders": themeToken("borders", "#e5e7ea"), "--card_bg": themeToken("card_bg", "#ffffff"), "--primary": themeToken("primary", "#005287"), "--form_border": themeToken("form_border", "#e5e7ea"), "--form_radius": themeToken("form_radius", "4px") } as CSSProperties;
  const groupId = Array.isArray(query.group) ? query.group[0] : query.group;
  const selected = groups.find((group) => group.id === groupId) || null;
  const authenticated = groups.find((group) => group.group_key === "authenticated");
  const previewGroups = selected ? [selected.id, authenticated?.id || ""].filter(Boolean) : null;
  const [ownGroups, companyIds] = await Promise.all([
    viewerGroupIds(person.id),
    membershipCompanyIds(person.id),
  ]);
  const previewGroupIds = previewGroups || [...ownGroups];
  const [panels, switcher] = await Promise.all([
    loadBoard(dashboard.draft, {
      personId: person.id,
      companyId,
      staff: selected?.group_key === "staff",
      verified: selected?.group_key !== "unverified",
      previewGroups,
      ranges: analyticsRanges(query),
    }),
    dashboardSwitcherState(person.id, dashboard.id, { companyIds: companyIds.length ? companyIds : (companyId ? [companyId] : []), groups: previewGroupIds, enabled: false }).catch(() => undefined),
  ]);
  return (
    <main>
      <HeadingHelp title={`Preview ${dashboard.title}`} text="Choose a team to see the pages that team can open. Preview does not publish." />
      <form className="panel" method="get">
        <label htmlFor="preview-group">Team</label>
        <select id="preview-group" name="group" defaultValue={selected?.id || ""}>
          <option value="">Your own access</option>
          {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
        <button type="submit">Show this team</button>
      </form>
      <div style={frameVars}>
        <DashboardPageFrame page={dashboard.draft.page}>
          <DashboardBoard panels={panels} switcher={switcher} />
        </DashboardPageFrame>
      </div>
      <p><Link href={`/admin/dashboards/${dashboard.id}`}>Back to the dashboard</Link></p>
    </main>
  );
}
