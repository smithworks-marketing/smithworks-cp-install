"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { loadedDocumentAdmin, needsPublicStyleReload, shouldReloadDocument } from "@/lib/admin-chrome";
import { bindFiveStar } from "@/lib/five-star-boot";

const CHROME_KEY = "sw-chrome-reload";
const STYLE_KEY = "sw-style-reload";

function remember(key: string, mark: string) {
  try {
    if (sessionStorage.getItem(key) === mark) return false;
    sessionStorage.setItem(key, mark);
    return true;
  } catch {
    return false;
  }
}

function forget(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* private browsing can block storage */
  }
}

export function DocumentChrome({ initialAdmin }: { initialAdmin: boolean }) {
  const pathname = usePathname() || "";
  useLayoutEffect(() => {
    const record = window as Window & { __swDocumentAdmin?: boolean };
    const documentAdmin = loadedDocumentAdmin(record.__swDocumentAdmin, initialAdmin);
    record.__swDocumentAdmin = documentAdmin;
    const mark = `chrome ${location.pathname}${location.search}`;
    if (!shouldReloadDocument(documentAdmin, pathname)) {
      let landed = false;
      try {
        landed = Boolean(sessionStorage.getItem(CHROME_KEY));
      } catch {
        /* private browsing can block storage */
      }
      if (landed) {
        if ("scrollRestoration" in history) history.scrollRestoration = "manual";
        window.scrollTo(0, 0);
        requestAnimationFrame(() => {
          window.scrollTo(0, 0);
        });
      } else if ("scrollRestoration" in history) history.scrollRestoration = "auto";
      forget(CHROME_KEY);
      return;
    }
    if (!remember(CHROME_KEY, mark)) return;
    document.documentElement.style.visibility = "hidden";
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    location.reload();
  }, [initialAdmin, pathname]);
  useLayoutEffect(() => {
    const reloadIfBare = () => {
      const hasPublicMarkup = Boolean(document.querySelector(".sw-module"));
      const hasPublicStyle = Boolean(document.querySelector('style[data-sw-public="1"]'));
      if (!needsPublicStyleReload(location.pathname, hasPublicMarkup, hasPublicStyle)) {
        if (hasPublicStyle) forget(STYLE_KEY);
        return;
      }
      const mark = `public-style ${location.pathname}${location.search}`;
      if (!remember(STYLE_KEY, mark)) return;
      document.documentElement.style.visibility = "hidden";
      location.reload();
    };
    reloadIfBare();
    const observer = new MutationObserver(reloadIfBare);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pathname, initialAdmin]);
  useLayoutEffect(() => {
    const ownSheets = () => [...document.querySelectorAll('link[rel="stylesheet"]')].filter((node): node is HTMLLinkElement => node instanceof HTMLLinkElement && node.href.startsWith(location.origin));
    const clearLoaded = () => {
      const sheets = ownSheets();
      if (sheets.length && sheets.every((sheet) => sheet.sheet)) forget(STYLE_KEY);
    };
    const onError = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLLinkElement) || target.rel !== "stylesheet") return;
      if (!target.href.startsWith(location.origin)) return;
      const mark = `${location.pathname}${location.search} ${target.href}`;
      if (!remember(STYLE_KEY, mark)) return;
      document.documentElement.style.visibility = "hidden";
      location.reload();
    };
    window.addEventListener("error", onError, true);
    for (const sheet of ownSheets()) sheet.addEventListener("load", clearLoaded);
    clearLoaded();
    return () => {
      window.removeEventListener("error", onError, true);
      for (const sheet of ownSheets()) sheet.removeEventListener("load", clearLoaded);
    };
  }, [pathname]);
  useLayoutEffect(() => {
    bindFiveStar(document);
  }, [pathname]);
  return null;
}
