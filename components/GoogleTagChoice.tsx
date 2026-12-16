"use client";

import { useState } from "react";

export function GoogleTagChoice({ kind, measurementId, containerId }: { kind: string; measurementId: string; containerId: string }) {
  const [mode, setMode] = useState(kind === "tag-manager" ? "tag-manager" : "analytics");
  const [measurement, setMeasurement] = useState(measurementId);
  const [container, setContainer] = useState(containerId);
  return (
    <>
      <fieldset className="admin-choices">
        <legend>Tag</legend>
        <label className="editor-check">
          <input type="radio" name="kind" value="analytics" checked={mode === "analytics"} onChange={() => setMode("analytics")} />
          Measurement ID
        </label>
        <label className="editor-check">
          <input type="radio" name="kind" value="tag-manager" checked={mode === "tag-manager"} onChange={() => setMode("tag-manager")} />
          Tag Manager
        </label>
      </fieldset>
      {mode === "analytics" ? (
        <>
          <label htmlFor="measurement-id">Measurement ID</label>
          <input id="measurement-id" name="measurementId" value={measurement} placeholder="G-XXXXXXXX" onChange={(event) => setMeasurement(event.target.value)} />
        </>
      ) : (
        <>
          <label htmlFor="container-id">Container ID</label>
          <input id="container-id" name="containerId" value={container} placeholder="GTM-XXXXXXX" onChange={(event) => setContainer(event.target.value)} />
        </>
      )}
    </>
  );
}
