"use client";

import { useState } from "react";
import { Group } from "@/components/ModuleGroup";
import { SwitchRow } from "@/components/HeroEditor";
import { ALIGNS, BUTTON_STYLES, buttonStyleLabel, type Align, type ButtonStyle } from "@/lib/hero";
import type { TryAgain } from "@/lib/try-again";

export function TryAgainFields({ start }: { start: TryAgain }) {
  const [align, setAlign] = useState<Align>(start.align);
  const [alignMd, setAlignMd] = useState<"" | Align>(start.alignMd);
  const [alignSm, setAlignSm] = useState<"" | Align>(start.alignSm);
  const [style, setStyle] = useState<ButtonStyle>(start.style);
  return (
    <Group id="try-again" title="Try again" fresh help="Try again stays on the screen and is not a module. Left is the start. Button style is used on a public address. An admin screen keeps the admin button.">
      <input type="hidden" name="tryAlign" value={align} />
      <input type="hidden" name="tryAlignMd" value={alignMd} />
      <input type="hidden" name="tryAlignSm" value={alignSm} />
      <input type="hidden" name="tryStyle" value={style} />
      <label htmlFor="try-align">Button alignment, LG/XL</label>
      <select id="try-align" value={align} onChange={(event) => setAlign(event.target.value as Align)}>
        {ALIGNS.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
      </select>
      <SwitchRow id="try-align-md" label="Override text alignment (MD)" help="A different alignment on a medium screen. Off keeps the larger alignment." checked={Boolean(alignMd)} onChange={(checked) => setAlignMd(checked ? align : "")} />
      {alignMd ? (
        <select aria-label="Try again MD alignment" value={alignMd} onChange={(event) => setAlignMd(event.target.value as Align)}>
          {ALIGNS.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
        </select>
      ) : null}
      <SwitchRow id="try-align-sm" label="Override text alignment (SM)" help="A different alignment on a small screen, including the smallest. Off keeps the larger alignment." checked={Boolean(alignSm)} onChange={(checked) => setAlignSm(checked ? align : "")} />
      {alignSm ? (
        <select aria-label="Try again SM alignment" value={alignSm} onChange={(event) => setAlignSm(event.target.value as Align)}>
          {ALIGNS.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
        </select>
      ) : null}
      <label htmlFor="try-style">Button style</label>
      <select id="try-style" value={style} onChange={(event) => setStyle(event.target.value as ButtonStyle)}>
        {BUTTON_STYLES.map((item) => <option key={item} value={item}>{buttonStyleLabel(item)}</option>)}
      </select>
    </Group>
  );
}
