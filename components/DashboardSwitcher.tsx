"use client";

import { chooseDashboardHomeAction } from "@/app/dashboard/actions";

export type SwitcherState = {
  options: Array<{ id: string; title: string }>;
  currentId: string;
  isDefault: boolean;
  canClear: boolean;
  enabled: boolean;
};

export function DashboardSwitcher({ switcher }: { switcher: SwitcherState }) {
  return (
    <div className="dashboard-switcher">
      <select
        className="form-select"
        id={`switch-${switcher.currentId}`}
        aria-label="Dashboards"
        value={switcher.currentId}
        onChange={(event) => {
          const next = event.target.value;
          if (next && next !== switcher.currentId) window.location.assign(`/dashboard/view/${next}`);
        }}
      >
        {switcher.options.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
      </select>
      {switcher.enabled && !switcher.isDefault ? (
        <form action={chooseDashboardHomeAction}>
          <input type="hidden" name="dashboardId" value={switcher.currentId} />
          <button className="btn btn-primary" type="submit" name="intent" value="set">Set as Default</button>
        </form>
      ) : null}
      {switcher.enabled && switcher.canClear ? (
        <form action={chooseDashboardHomeAction}>
          <input type="hidden" name="dashboardId" value={switcher.currentId} />
          <button className="btn btn-secondary" type="submit" name="intent" value="clear">Use the role home</button>
        </form>
      ) : null}
    </div>
  );
}
