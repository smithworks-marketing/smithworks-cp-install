"use client";

import { useState } from "react";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { TextAlignRow } from "@/components/TextAlignRow";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { type HeadingAlign } from "@/lib/hero";

export function RichTextFields({
  align,
  name,
  defaultValue,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize,
}: {
  align: HeadingAlign;
  name: string;
  defaultValue: string;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
}) {
  const [box, setBox] = useState<HeadingAlign>(align);
  const shown = box === "auto" ? "left" : box;
  return (
    <>
      <RichTextEditor name={name} defaultValue={defaultValue} files={files} folders={folders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} contentClass={`sw-align-${shown}`} />
      <TextAlignRow id="rich-text-align" name="richTextAlign" value={box} onChange={setBox} help="Auto follows the Style tab. A picture in the text keeps its own alignment." />
    </>
  );
}
