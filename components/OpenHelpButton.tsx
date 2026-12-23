"use client";

export function OpenHelpButton({ children }: { children: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("swcp-open-help"))}>{children}</button>
  );
}
