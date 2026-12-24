"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { visitPath } from "@/lib/visit-source";

const MAX_MS = 30 * 60 * 1000;
const recentVisits = new Map<string, { id: string; at: number }>();

function clientId(path: string) {
  const hit = recentVisits.get(path);
  if (hit && Date.now() - hit.at < 2000) return hit.id;
  const id = crypto.randomUUID();
  recentVisits.set(path, { id, at: Date.now() });
  return id;
}

export function VisitBeacon() {
  const pathname = usePathname() || "";
  useEffect(() => {
    const path = visitPath(pathname);
    if (!path) return;
    let visitId = "";
    let dead = false;
    const started = Date.now();
    const sendTime = () => {
      if (!visitId) return;
      const ms = Math.min(Date.now() - started, MAX_MS);
      const body = JSON.stringify({ id: visitId, ms });
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/visits", new Blob([body], { type: "application/json" }));
        return;
      }
      fetch("/api/visits", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    };
    const start = window.setTimeout(() => {
      fetch("/api/visits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clientId: clientId(path),
          path,
          title: document.title,
          referrer: document.referrer,
          search: window.location.search,
        }),
      }).then(async (response) => {
        if (!response.ok || dead) return;
        const data = await response.json().catch(() => ({})) as { id?: string };
        visitId = String(data.id || "");
      }).catch(() => undefined);
    }, 0);
    const tick = window.setInterval(sendTime, 15000);
    const onHide = () => {
      if (document.visibilityState === "hidden") sendTime();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", sendTime);
    return () => {
      dead = true;
      window.clearTimeout(start);
      window.clearInterval(tick);
      sendTime();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", sendTime);
    };
  }, [pathname]);
  return null;
}
