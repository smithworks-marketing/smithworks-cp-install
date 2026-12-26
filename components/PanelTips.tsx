"use client";

import { useEffect } from "react";

function place(help: HTMLElement) {
  const tip = help.querySelector<HTMLElement>(".file-help-tip");
  const side = help.closest<HTMLElement>(".editor-side");
  if (!tip || !side) return;
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const sideBox = side.getBoundingClientRect();
  const helpBox = help.getBoundingClientRect();
  if (helpBox.width === 0) return;
  const pad = rem;
  const width = Math.min(16 * rem, Math.max(8 * rem, sideBox.width - pad * 2));
  let left = helpBox.left;
  if (left + width > sideBox.right - pad) left = sideBox.right - pad - width;
  if (left < sideBox.left + pad) left = sideBox.left + pad;
  tip.style.width = `${width}px`;
  tip.style.left = `${left - helpBox.left}px`;
  tip.style.right = "auto";
}

export function PanelTips() {
  useEffect(() => {
    function fromEvent(event: Event) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const help = target.closest<HTMLElement>(".editor-side .file-help");
      if (help) place(help);
    }
    function refit() {
      document.querySelectorAll<HTMLElement>(".editor-side .file-help").forEach(place);
    }
    document.addEventListener("pointerover", fromEvent);
    document.addEventListener("focusin", fromEvent);
    const observer = new ResizeObserver(refit);
    document.querySelectorAll(".editor-side").forEach((side) => observer.observe(side));
    return () => {
      document.removeEventListener("pointerover", fromEvent);
      document.removeEventListener("focusin", fromEvent);
      observer.disconnect();
    };
  }, []);
  return null;
}
