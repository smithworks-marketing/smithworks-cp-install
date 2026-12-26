"use client";

import { useLayoutEffect } from "react";

export function SiteErrorFrame({
  publicClass,
  variables,
  cover = false,
}: {
  publicClass: string;
  variables: Record<string, string>;
  cover?: boolean;
}) {
  useLayoutEffect(() => {
    const helpOff = document.body.classList.contains("help-off");
    document.body.dataset.siteError = cover ? "cover" : "page";
    document.body.className = `${publicClass}${helpOff ? " help-off" : ""}`;
    for (const [key, value] of Object.entries(variables)) {
      if (value) document.body.style.setProperty(key, value);
      else document.body.style.removeProperty(key);
    }
    return () => {
      delete document.body.dataset.siteError;
    };
  }, [publicClass, variables, cover]);
  return <span hidden data-site-error="" />;
}

export function SiteErrorStyles({ themeCss = "", fontCss = "" }: { themeCss?: string; fontCss?: string }) {
  useLayoutEffect(() => {
    if (!document.querySelector('link[href="/theme-bootstrap"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/theme-bootstrap";
      document.head.appendChild(link);
    }
    if (!document.querySelector('link[href^="/theme-css"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/theme-css";
      document.head.appendChild(link);
    }
    if (themeCss && !document.querySelector('link[href^="/theme-css"]') && !document.querySelector('style[data-sw-public="1"]')) {
      const style = document.createElement("style");
      style.setAttribute("data-sw-public", "1");
      style.textContent = themeCss;
      document.head.appendChild(style);
    }
    if (fontCss && !document.querySelector("style[data-sw-fonts]")) {
      const style = document.createElement("style");
      style.setAttribute("data-sw-fonts", "1");
      style.textContent = fontCss;
      document.head.appendChild(style);
    }
  }, [themeCss, fontCss]);
  return null;
}
