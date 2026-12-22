"use client";

import { useState, type ReactNode } from "react";

export function ExtensionTabs({ initial = "configure", configure, access }: { initial?: string; configure: ReactNode; access: ReactNode }) {
  const [tab, setTab] = useState(initial === "access" ? "access" : "configure");
  return (
    <>
      <div className="page-subtabs" role="tablist" aria-label="Extension">
        <button type="button" role="tab" aria-selected={tab === "configure"} onClick={() => setTab("configure")}>Configure</button>
        <button type="button" role="tab" aria-selected={tab === "access"} onClick={() => setTab("access")}>Access</button>
      </div>
      {tab === "access" ? access : configure}
    </>
  );
}
