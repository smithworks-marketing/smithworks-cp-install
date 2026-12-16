"use client";

import { ReportTable } from "@/components/ReportTable";
import type { ReportLayout } from "@/lib/report-layout";

export type AuditRow = {
  id: string;
  at: string;
  action: string;
  target: string;
  result: string;
  organization: string;
};

export function AuditBoard({ rows, layout }: { rows: AuditRow[]; layout: ReportLayout }) {
  return (
    <ReportTable
      report="audit"
      layout={layout}
      rows={rows}
      empty="No admin actions match that filter."
      search
      searchLabel="Action or target"
      haystack={(row) => `${row.action} ${row.target} ${row.organization}`}
      rowKey={(row) => row.id}
      columns={[
        { key: "at", label: "Time", sort: (row) => row.at, cell: (row) => row.at },
        { key: "action", label: "Action", sort: (row) => row.action, cell: (row) => row.action },
        { key: "target", label: "Target", sort: (row) => row.target, cell: (row) => row.target },
        { key: "result", label: "Result", sort: (row) => row.result, cell: (row) => row.result },
        { key: "organization", label: "Organization", sort: (row) => row.organization, cell: (row) => row.organization || "—" },
      ]}
    />
  );
}
