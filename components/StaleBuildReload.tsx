"use client";

import { useEffect } from "react";
import { clearStaleBuildReload, isStaleBuildError, reloadForStaleBuild } from "@/lib/stale-build";

export function StaleBuildReload() {
  useEffect(() => {
    const timer = window.setTimeout(() => clearStaleBuildReload(), 2000);
    const onReject = (event: PromiseRejectionEvent) => {
      if (!isStaleBuildError(event.reason)) return;
      event.preventDefault();
      reloadForStaleBuild();
    };
    const onError = (event: ErrorEvent) => {
      if (!isStaleBuildError(event.error) && !isStaleBuildError(event.message)) return;
      reloadForStaleBuild();
    };
    window.addEventListener("unhandledrejection", onReject);
    window.addEventListener("error", onError);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("unhandledrejection", onReject);
      window.removeEventListener("error", onError);
    };
  }, []);
  return null;
}
