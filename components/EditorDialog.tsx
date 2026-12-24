"use client";

import { Children, isValidElement, useEffect, useState, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

function isFooter(node: ReactNode) {
  if (!isValidElement(node)) return false;
  const className = String((node.props as { className?: string }).className || "");
  return className.split(/\s+/).includes("actions") || className.split(/\s+/).includes("dialog-footer");
}

function Caret({ direction }: { direction: "up" | "down" }) {
  return (
    <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
      <path d={direction === "down" ? "M1 1.5 6 6.5 11 1.5" : "M1 6.5 6 1.5 11 6.5"} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EditorDialog({
  title,
  wide = false,
  files = false,
  dirty = false,
  onHold,
  onClose,
  onEscape,
  children,
}: {
  title: string;
  wide?: boolean;
  files?: boolean;
  dirty?: boolean;
  onHold?: () => void;
  onClose: () => void;
  onEscape?: () => void;
  children: ReactNode;
}) {
  const close = useRef(onClose);
  const escape = useRef(onEscape || onClose);
  const dirtyRef = useRef(dirty);
  const holdRef = useRef(onHold);
  close.current = onClose;
  escape.current = onEscape || onClose;
  dirtyRef.current = dirty;
  holdRef.current = onHold;
  const dialog = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [canUp, setCanUp] = useState(false);
  const [canDown, setCanDown] = useState(false);
  const nodes = Children.toArray(children);
  const footer = nodes.filter(isFooter);
  const body = nodes.filter((node) => !isFooter(node));
  function readScroll() {
    const pane = scroller.current;
    if (!pane || files) {
      setCanUp(false);
      setCanDown(false);
      return;
    }
    setCanUp(pane.scrollTop > 2);
    setCanDown(pane.scrollTop + pane.clientHeight < pane.scrollHeight - 2);
  }
  function scrollByCaret(direction: 1 | -1) {
    const pane = scroller.current;
    const root = dialog.current;
    if (!pane || !root) return;
    const step = Math.max(120, root.clientHeight * 0.75);
    pane.scrollBy({ top: direction * step, behavior: "smooth" });
  }
  function holdOpen() {
    holdRef.current?.();
    window.setTimeout(() => {
      const root = dialog.current;
      const save = root?.querySelector<HTMLElement>("[data-dialog-save]");
      save?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      if (!save) return;
      save.classList.remove("is-pulse");
      void save.offsetWidth;
      save.classList.add("is-pulse");
      window.setTimeout(() => save.classList.remove("is-pulse"), 5000);
    }, 40);
  }
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (escape.current === close.current && dirtyRef.current) holdOpen();
      else escape.current();
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    dialog.current?.querySelector<HTMLElement>("input:not([type='hidden']), textarea, button:not(.dialog-caret):not(.file-help-button)")?.focus();
    readScroll();
    const pane = scroller.current;
    pane?.addEventListener("scroll", readScroll);
    window.addEventListener("resize", readScroll);
    return () => {
      pane?.removeEventListener("scroll", readScroll);
      window.removeEventListener("resize", readScroll);
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(readScroll);
    return () => cancelAnimationFrame(frame);
  });
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target !== event.currentTarget) return;
      if (dirtyRef.current) holdOpen();
      else close.current();
    }}>
      <div className={`editor-dialog${wide ? " is-wide" : ""}${files ? " is-files" : ""}`} role="dialog" aria-modal="true" aria-label={title} ref={dialog}>
        <h2>{title}</h2>
        <div className="dialog-pane">
          <div className="dialog-scroll" ref={scroller}>
            {body}
          </div>
          {canUp ? <button type="button" className="dialog-caret is-up" aria-label="Scroll up" onClick={() => scrollByCaret(-1)}><Caret direction="up" /></button> : null}
          {canDown ? <button type="button" className="dialog-caret is-down" aria-label="Scroll down" onClick={() => scrollByCaret(1)}><Caret direction="down" /></button> : null}
        </div>
        {footer}
      </div>
    </div>,
    document.body,
  );
}
