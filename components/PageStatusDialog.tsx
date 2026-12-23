"use client";

import { useState } from "react";
import { pageStatusAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { FieldHelp } from "@/components/FieldHelp";

export function PageStatusDialog({
  id,
  title,
  status,
  homepage,
  date,
  time,
  onClose,
}: {
  id: string;
  title: string;
  status: string;
  homepage: boolean;
  date: string;
  time: string;
  onClose: () => void;
}) {
  const published = status === "published";
  const [when, setWhen] = useState(date);
  const [clock, setClock] = useState(time);
  return (
    <EditorDialog title={published ? "Unpublish this page?" : "Publish this page?"} onClose={onClose}>
      <p>{published ? `Unpublish ${title} now, or choose a date and leave it live until then.` : `Publish ${title} now, or choose a date and leave it unpublished until then.`}</p>
      {published && homepage ? <p>This page is the homepage. Unpublish now clears that.</p> : null}
      <form id="page-status" action={pageStatusAction}>
        <input name="id" type="hidden" value={id} />
        <input name="status" type="hidden" value={status} />
        <p className="label-row">
          <label htmlFor="status-date">Date</label>
          <FieldHelp label="Date" text="A date with no time runs at midnight, Boise time. A time with no date does nothing." />
        </p>
        <div className="schedule-when">
          <input id="status-date" name="date" type="date" aria-label="Date" value={when} onChange={(event) => setWhen(event.target.value)} />
          <input id="status-time" name="time" type="time" aria-label="Time" value={clock} onChange={(event) => setClock(event.target.value)} />
        </div>
      </form>
      <p className="actions">
        <button type="button" className="dialog-secondary" onClick={onClose}>Cancel</button>
        <button className="dialog-secondary" type="submit" form="page-status" name="choice" value="schedule" disabled={!when}>{published ? "Schedule unpublish" : "Schedule publish"}</button>
        <button className="dialog-primary" type="submit" form="page-status" name="choice" value="now">{published ? "Unpublish now" : "Publish now"}</button>
      </p>
    </EditorDialog>
  );
}
