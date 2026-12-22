"use client";

import { useLayoutEffect } from "react";

type MenuName = "admin" | "page" | "help" | "user";

function settleBarOverHeader() {
  const bar = document.querySelector(".admin-bar");
  const header = document.querySelector(".public-frame .sw-header");
  if (!(bar instanceof HTMLElement) || !(header instanceof HTMLElement)) return;
  if (header.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom - 1) return;
  if (window.scrollY > bar.offsetHeight + 8) return;
  window.scrollTo(0, 1);
  window.scrollTo(0, 0);
}

function setMenu(bar: HTMLElement, which: MenuName | null) {
  bar.classList.toggle("is-open", which === "admin");
  bar.classList.toggle("is-page", which === "page");
  bar.classList.toggle("is-help", which === "help");
  bar.classList.toggle("is-user", which === "user");
  bar.querySelector(".bar-toggle")?.setAttribute("aria-expanded", which === "admin" ? "true" : "false");
  bar.querySelector(".bar-page-toggle")?.setAttribute("aria-expanded", which === "page" ? "true" : "false");
  bar.querySelector(".bar-help > a")?.setAttribute("aria-expanded", which === "help" ? "true" : "false");
  bar.querySelector(".user-menu > a")?.setAttribute("aria-expanded", which === "user" ? "true" : "false");
  delete document.documentElement.dataset.adminMenu;
}

export function AdminBarShell({ children }: { children: React.ReactNode }) {
  useLayoutEffect(() => {
    const bar = document.querySelector(".admin-bar");
    if (!(bar instanceof HTMLElement)) return;
    const apply = () => {
      if (document.body.classList.contains("public-frame")) document.body.style.setProperty("--admin-bar-space", `${bar.offsetHeight}px`);
      settleBarOverHeader();
    };
    apply();
    let follow = 0;
    const frame = requestAnimationFrame(apply);
    const later = requestAnimationFrame(() => {
      follow = requestAnimationFrame(apply);
    });
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(later);
      cancelAnimationFrame(follow);
      observer.disconnect();
    };
  }, []);
  return (
    <div
      className="admin-bar"
      onClick={(event) => {
        const bar = event.currentTarget;
        const target = event.target instanceof Element ? event.target : null;
        if (!target) return;
        const narrow = window.matchMedia("(max-width: 800px)").matches;
        if (target.closest(".bar-toggle")) {
          setMenu(bar, bar.classList.contains("is-open") ? null : "admin");
          return;
        }
        if (target.closest(".bar-page-toggle")) {
          setMenu(bar, bar.classList.contains("is-page") ? null : "page");
          return;
        }
        if (narrow && target.closest(".bar-help > a")) {
          setMenu(bar, bar.classList.contains("is-help") ? null : "help");
          return;
        }
        if (narrow && target.closest(".user-menu > a")) {
          setMenu(bar, bar.classList.contains("is-user") ? null : "user");
          return;
        }
        if (target.closest("form")) return;
        if (target.closest(".bar-main a, .bar-main button, .page-tabs a, .page-tabs button, .bar-help li a, .bar-help li button, .user-menu li a, .user-menu li button")) {
          setMenu(bar, null);
        }
      }}
    >
      {children}
    </div>
  );
}
