"use client";

import Link from "next/link";
import { useRef } from "react";

const HOLD_MS = 200;

function shutUntilPointerLeaves() {
  document.documentElement.dataset.adminMenu = "shut";
  const watch = () => {
    if (!document.querySelector(".admin-bar .menu:hover")) {
      delete document.documentElement.dataset.adminMenu;
      window.removeEventListener("pointermove", watch);
    }
  };
  window.addEventListener("pointermove", watch);
}

export function AdminMenu({ href, label, ariaLabel, className = "", holdOnNarrow = false, children }: { href: string; label: React.ReactNode; ariaLabel?: string; className?: string; holdOnNarrow?: boolean; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);

  function remember(target: EventTarget | null) {
    const menu = root.current;
    if (!menu) return;
    window.clearTimeout(timer.current);
    timer.current = 0;
    const element = target instanceof Element ? target : null;
    const branch = element?.closest(".menu-branch");
    const keep = new Set<Element>();
    if (branch && menu.contains(branch)) {
      let node: Element | null = branch;
      while (node && node !== menu) {
        if (node.classList.contains("menu-branch")) keep.add(node);
        node = node.parentElement;
      }
    }
    menu.classList.add("menu-hold");
    menu.querySelectorAll(".menu-branch.menu-hold").forEach((node) => {
      if (!keep.has(node)) node.classList.remove("menu-hold");
    });
    keep.forEach((node) => node.classList.add("menu-hold"));
  }

  function release() {
    const menu = root.current;
    if (!menu) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      menu.classList.remove("menu-hold");
      menu.querySelectorAll(".menu-hold").forEach((node) => node.classList.remove("menu-hold"));
      timer.current = 0;
    }, HOLD_MS);
  }

  function dropHold() {
    const menu = root.current;
    window.clearTimeout(timer.current);
    timer.current = 0;
    menu?.classList.remove("menu-hold");
    menu?.querySelectorAll(".menu-hold").forEach((node) => node.classList.remove("menu-hold"));
  }

  return (
    <div
      ref={root}
      className={`menu${className ? ` ${className}` : ""}`}
      onPointerOver={(event) => remember(event.target)}
      onPointerLeave={release}
      onClick={(event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest("form")) return;
        const icon = target ? target.closest(".bar-help > a, .user-menu > a") : null;
        if (holdOnNarrow && icon && window.matchMedia("(max-width: 800px)").matches) return;
        dropHold();
        shutUntilPointerLeaves();
        const link = event.target instanceof Element ? event.target.closest("a") : null;
        if (link instanceof HTMLElement) link.blur();
      }}
    >
      <Link
        href={href}
        aria-label={ariaLabel}
        onClick={(event) => {
          if (holdOnNarrow && window.matchMedia("(max-width: 800px)").matches) event.preventDefault();
        }}
      >{label}</Link>
      {children}
    </div>
  );
}
