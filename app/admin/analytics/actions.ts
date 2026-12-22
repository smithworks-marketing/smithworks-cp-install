"use server";

import { getSetting, setSetting } from "@/lib/data/operations";
import { reportLayout, type ReportLayout } from "@/lib/report-layout";
import { currentPerson } from "@/lib/session";

const KEY = /^[a-z0-9-]{1,40}$/;

export async function saveReportLayout(report: string, layout: ReportLayout) {
  const person = await currentPerson();
  if (!person || !KEY.test(report)) return;
  const saved = reportLayout(layout, layout.order, layout.sort, layout.direction);
  await setSetting(`report:${person.id}:${report}`, JSON.stringify(saved));
}

export async function readReportLayout(personId: string, report: string, columns: string[], sort: string, direction: "asc" | "desc") {
  if (!KEY.test(report)) return reportLayout(null, columns, sort, direction);
  let parsed: unknown = {};
  try {
    const raw = await getSetting(`report:${personId}:${report}`);
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    parsed = {};
  }
  return reportLayout(parsed, columns, sort, direction);
}
