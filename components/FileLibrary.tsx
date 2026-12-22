"use client";

import { useState } from "react";
import { FileBrowser, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";

export function FileLibrary({
  files,
  folders,
  canDelete,
}: {
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
}) {
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  return (
    <div className="editor-dialog is-files file-manager">
      <FileBrowser
        files={library}
        folders={libraryFolders}
        value=""
        canDelete={canDelete}
        kind="library"
        onChange={() => undefined}
        onFiles={setLibrary}
        onFolders={setLibraryFolders}
      />
    </div>
  );
}
