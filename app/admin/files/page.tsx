import { HeadingHelp } from "@/components/HeadingHelp";
import { FileLibrary } from "@/components/FileLibrary";
import { listFileFolders, listLibraryFiles } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";

export default async function FilesPage() {
  const { caps } = await requireStaff();
  const [files, folders] = await Promise.all([listLibraryFiles(), listFileFolders()]);
  const canDelete = caps.has("files.manage") || caps.has("pages.draft") || caps.has("pages.publish");
  return (
    <main>
      <HeadingHelp title="Files" text="JPG, PNG, WebP, SVG, and WOFF2 are public. A PDF stays private. A WOFF2 file name is the font name." />
      <FileLibrary
        canDelete={canDelete}
        files={files.map((file) => ({ id: file.id, name: file.name, folderId: file.folder_id || "", bytes: Number(file.bytes), mime: file.mime, visibility: file.visibility }))}
        folders={folders.map((folder) => ({ id: folder.id, name: folder.name, parentId: folder.parent_id || "" }))}
      />
    </main>
  );
}
