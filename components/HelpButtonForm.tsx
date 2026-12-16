"use client";

import { useState } from "react";
import { saveHelpButtonAction } from "@/app/admin/extensions/actions";
import { helpButtonPlace } from "@/lib/help-button";

const PLACES = [
  ["right", "Bottom right"],
  ["left", "Bottom left"],
  ["hidden", "Hidden"],
] as const;

export function HelpButtonForm({ place }: { place: string }) {
  const current = helpButtonPlace(place);
  const [value, setValue] = useState(current);
  return (
    <form action={saveHelpButtonAction} className="panel">
      <label htmlFor="help-button-place">Button</label>
      <select id="help-button-place" name="place" value={value} onChange={(event) => setValue(helpButtonPlace(event.target.value))}>
        {PLACES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <p className="actions"><button type="submit" disabled={value === current}>Save</button></p>
    </form>
  );
}
