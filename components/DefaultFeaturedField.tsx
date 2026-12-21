"use client";

import { useEffect, useRef, useState } from "react";
import { FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";

export function DefaultFeaturedField({
  imageId,
  files,
  folders,
  canDelete,
}: {
  imageId: string;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
}) {
  const [value, setValue] = useState(imageId);
  const [library, setLibrary] = useState(files);
  const [folderList, setFolderList] = useState(folders);
  const input = useRef<HTMLInputElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    input.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [value]);
  return (
    <>
      <input ref={input} name="defaultFeaturedImage" type="hidden" value={value} />
      <FilePicker files={library} folders={folderList} value={value} canDelete={canDelete} onChange={setValue} onFiles={setLibrary} onFolders={setFolderList} />
    </>
  );
}
