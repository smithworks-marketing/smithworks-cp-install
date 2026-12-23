"use client";

import { useEffect, useState } from "react";

export function ThemeSwitcher({ themes, current }: { themes: Array<{ key: string; name: string }>; current: string }) {
  const [picked, setPicked] = useState(current);
  useEffect(() => setPicked(current), [current]);
  function jump(key: string) {
    if (!key || key === current) return;
    setPicked(key);
    const form = document.querySelector<HTMLFormElement>("form.editor-studio");
    const next = form?.querySelector<HTMLInputElement>("input[name=nextView]");
    if (next) next.value = key;
    if (form?.dataset.cssDirty === "true") {
      form.querySelector<HTMLButtonElement>("[data-css-save]")?.click();
      return;
    }
    if (form?.dataset.dirty === "true") {
      const submitter = form.querySelector<HTMLButtonElement>("[data-theme-jump]");
      if (submitter) form.requestSubmit(submitter);
      else form.requestSubmit();
      return;
    }
    window.location.assign(`/admin/theme?view=${encodeURIComponent(key)}`);
  }
  return (
    <label className="theme-switcher">
      Theme Switcher
      <select value={picked} onChange={(event) => jump(event.target.value)}>
        {themes.map((theme) => <option key={theme.key} value={theme.key}>{theme.name}</option>)}
      </select>
    </label>
  );
}
