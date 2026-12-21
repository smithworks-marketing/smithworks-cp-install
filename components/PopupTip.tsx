"use client";

import { createPortal } from "react-dom";

export function popupPlace(rect: DOMRect) {
  const above = rect.bottom + 72 > window.innerHeight;
  return {
    top: above ? rect.top - 6 : rect.bottom + 6,
    left: Math.min(Math.max(8, rect.left), window.innerWidth - 24),
    above,
  };
}

export function PopupTip({ text, place }: { text: string; place: ReturnType<typeof popupPlace> | null }) {
  if (!place) return null;
  return createPortal(
    <span className="popup-tip" role="tooltip" style={{ top: place.top, left: place.left, transform: place.above ? "translateY(-100%)" : undefined }}>{text}</span>,
    document.body,
  );
}
