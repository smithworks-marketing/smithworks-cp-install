"use client";

import { useEffect } from "react";
import { refreshSessionAction } from "@/app/session-actions";
import { isStaleBuildError, reloadForStaleBuild } from "@/lib/stale-build";

const refreshGapMs = 4 * 60 * 1000;

export function SessionRefresh() {
  useEffect(() => {
    let timer = 0;
    function refresh() {
      if (document.visibilityState !== "visible") return;
      refreshSessionAction().catch((error) => {
        if (isStaleBuildError(error)) reloadForStaleBuild();
      });
    }
    refresh();
    timer = window.setInterval(refresh, refreshGapMs);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return null;
}
