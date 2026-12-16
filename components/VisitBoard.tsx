"use client";

import { ReportTable } from "@/components/ReportTable";
import type { ReportLayout } from "@/lib/report-layout";
import { TableClip } from "@/components/TableClip";
import { formatVisitDuration, formatVisitRate, visitDeviceLabel, visitSourceLabel } from "@/lib/visit-source";

export function VisitSources({ rows, layout }: { rows: Array<{ source: string; sessions: number; views: number }>; layout: ReportLayout }) {
  return (
    <ReportTable
      report="visits-sources"
      layout={layout}
      rows={rows}
      empty="No visits in this period."
      columns={[
        { key: "source", label: "Source", sort: (row) => visitSourceLabel(row.source), cell: (row) => visitSourceLabel(row.source) },
        { key: "sessions", label: "Sessions", sort: (row) => row.sessions, cell: (row) => String(row.sessions) },
        { key: "views", label: "Visits", sort: (row) => row.views, cell: (row) => String(row.views) },
      ]}
    />
  );
}

export function VisitDevices({ rows, layout }: { rows: Array<{ device: string; visitors: number }>; layout: ReportLayout }) {
  if (!rows.length) return null;
  return (
    <ReportTable
      report="visits-devices"
      layout={layout}
      rows={rows}
      empty=""
      columns={[
        { key: "device", label: "Device", sort: (row) => visitDeviceLabel(row.device), cell: (row) => visitDeviceLabel(row.device) },
        { key: "visitors", label: "Visitors", sort: (row) => row.visitors, cell: (row) => String(row.visitors) },
      ]}
    />
  );
}

export function VisitCampaigns({ rows, layout }: { rows: Array<{ campaign: string; sessions: number }>; layout: ReportLayout }) {
  if (!rows.length) return null;
  return (
    <>
      <h2>Campaigns</h2>
      <ReportTable
        report="visits-campaigns"
        layout={layout}
        rows={rows}
        empty=""
        columns={[
          { key: "campaign", label: "Campaign", sort: (row) => row.campaign, cell: (row) => row.campaign },
          { key: "sessions", label: "Sessions", sort: (row) => row.sessions, cell: (row) => String(row.sessions) },
        ]}
      />
    </>
  );
}

export function VisitPages({ rows, layout }: { rows: Array<{ path: string; title: string; views: number; visitors: number; entrances: number; bounces: number; avgMs: number | null }>; layout: ReportLayout }) {
  return (
    <ReportTable
      report="visits-pages"
      layout={layout}
      rows={rows}
      empty="No visits in this period."
      search
      searchLabel="Address or title"
      haystack={(row) => `${row.path} ${row.title}`}
      columns={[
        { key: "path", label: "Address", sort: (row) => row.path, cell: (row) => <TableClip text={row.path} cap /> },
        { key: "title", label: "Title", sort: (row) => row.title, cell: (row) => <TableClip text={row.title} cap /> },
        { key: "views", label: "Visits", sort: (row) => row.views, cell: (row) => String(row.views) },
        { key: "visitors", label: "Visitors", sort: (row) => row.visitors, cell: (row) => String(row.visitors) },
        { key: "entrances", label: "Entrances", sort: (row) => row.entrances, cell: (row) => String(row.entrances) },
        { key: "bounce", label: "Bounce rate", sort: (row) => row.entrances ? row.bounces / row.entrances : -1, cell: (row) => formatVisitRate(row.bounces, row.entrances) },
        { key: "time", label: "Avg. time", sort: (row) => row.avgMs || 0, cell: (row) => formatVisitDuration(row.avgMs) },
      ]}
    />
  );
}

export function VisitPeople({ rows, layout }: { rows: Array<{ id: string; name: string; email: string; views: number; seen: string; lastSeen: string }>; layout: ReportLayout }) {
  return (
    <ReportTable
      report="visits-people"
      layout={layout}
      rows={rows}
      empty="No signed-in visitors in this period."
      search
      searchLabel="Name or email"
      haystack={(row) => `${row.name} ${row.email}`}
      rowKey={(row) => row.id}
      columns={[
        { key: "name", label: "Name", sort: (row) => row.name, cell: (row) => row.name || row.email },
        { key: "email", label: "Email", sort: (row) => row.email, cell: (row) => row.email },
        { key: "views", label: "Visits", sort: (row) => row.views, cell: (row) => String(row.views) },
        { key: "lastSeen", label: "Last seen", sort: (row) => row.lastSeen, cell: (row) => row.seen },
      ]}
    />
  );
}
