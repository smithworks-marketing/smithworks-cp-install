"use client";

import { useEffect, useState } from "react";
import { createFolderAction, deleteImageAction, imageDetailsAction, imageUsageAction, moveImageAction, replaceImageAction, uploadFontAction, uploadImageAction, uploadLibraryAction, uploadVideoAction } from "@/app/admin/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/file-limit";
import { FILE_ACCEPT, FONT_ACCEPT, IMAGE_ACCEPT, VIDEO_ACCEPT } from "@/lib/upload-kind";

export type LibraryFile = { id: string; name: string; folderId?: string; bytes?: number; mime?: string; visibility?: string; weight?: string };
export type LibraryFolder = { id: string; name: string; parentId: string };

const FOLDER_KEY = "swcp-file-folder";
const VIEW_KEY = "swcp-file-view";

export function fileThumb(id: string) {
  return `/files/${id}?inline=1&w=160`;
}

export function filePreview(id: string) {
  return `/files/${id}?inline=1&w=800`;
}

export function rememberedFolder(folders: LibraryFolder[]) {
  if (typeof window === "undefined") return "";
  const id = localStorage.getItem(FOLDER_KEY) || "";
  return folders.some((folder) => folder.id === id) ? id : "";
}

export function uploadLibraryImage(file: File, files: LibraryFile[], folderId = "") {
  return uploadLibraryFile(file, files, folderId, "image");
}

export async function uploadLibraryFile(file: File, files: LibraryFile[], folderId = "", kind: "image" | "font" | "library" | "video" = "image"): Promise<{ error: string } | { id: string; files: LibraryFile[] }> {
  if (file.size > MAX_UPLOAD_BYTES) return { error: `Files must be ${MAX_UPLOAD_LABEL} or smaller.` };
  try {
    const form = new FormData();
    form.set("file", file);
    form.set("folder", folderId);
    const result = kind === "font" ? await uploadFontAction(form) : kind === "video" ? await uploadVideoAction(form) : kind === "library" ? await uploadLibraryAction(form) : await uploadImageAction(form);
    if ("error" in result) return { error: result.error || "Upload failed." };
    const next = { id: result.id, name: result.name, folderId: result.folderId || folderId, bytes: result.bytes || file.size, ...(result.weight ? { weight: result.weight } : {}), ...(kind === "library" ? { visibility: file.name.toLowerCase().endsWith(".pdf") ? "private" : "public" } : {}) };
    return { id: result.id, files: [next, ...files.filter((item) => item.id !== result.id)] };
  } catch {
    return { error: `The upload stopped. Files must be ${MAX_UPLOAD_LABEL} or smaller.` };
  }
}

function Picture({ id, large = false, version = 0, mark = "" }: { id: string; large?: boolean; version?: number; mark?: string }) {
  const [missing, setMissing] = useState(false);
  if (mark) return <span className={large ? "file-preview is-empty" : "file-thumb file-thumb-empty"}>{mark}</span>;
  if (!id || missing) return <span className={large ? "file-preview is-empty" : "file-thumb file-thumb-empty"} aria-hidden="true" />;
  const src = `${large ? filePreview(id) : fileThumb(id)}${version ? `&v=${version}` : ""}`;
  return <img className={large ? "file-preview" : "file-thumb"} src={src} alt="" onError={() => setMissing(true)} />;
}

function trail(folderId: string, folders: LibraryFolder[]) {
  const chain: LibraryFolder[] = [];
  let current = folders.find((folder) => folder.id === folderId);
  while (current) {
    chain.unshift(current);
    current = folders.find((folder) => folder.id === current?.parentId);
  }
  return chain;
}

function folderLabel(folder: LibraryFolder, folders: LibraryFolder[]) {
  return trail(folder.id, folders).map((item) => item.name).join(" / ");
}

function fileMark(file: LibraryFile) {
  const name = file.name.toLowerCase();
  if ((file.mime || "").startsWith("image/") || /\.(png|jpe?g|webp|svg)$/.test(name)) return "";
  const ext = file.name.split(".").pop() || "file";
  return ext.toUpperCase();
}

function sizeLine(file: LibraryFile, detail: { width: number; height: number } | null) {
  if (!detail) return "Reading the file…";
  if (detail.width) return `${detail.width} × ${detail.height} px`;
  if (file.name.toLowerCase().endsWith(".pdf")) return "PDF";
  if (file.name.toLowerCase().endsWith(".woff2")) return "WOFF2";
  return "No pixel size";
}

function swapAccept(kind: "image" | "font" | "library" | "video", file: LibraryFile) {
  if (kind === "font" || file.name.toLowerCase().endsWith(".woff2")) return FONT_ACCEPT;
  if (kind === "video" || (file.mime || "").startsWith("video/") || /\.(mp4|webm)$/i.test(file.name)) return VIDEO_ACCEPT;
  if (file.name.toLowerCase().endsWith(".pdf") || file.mime === "application/pdf") return "application/pdf,.pdf";
  return IMAGE_ACCEPT;
}

function formatBytes(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FolderIcon() {
  return (
    <svg className="folder-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill="currentColor" d="M3.5 6.2A1.7 1.7 0 0 1 5.2 4.5h4.1l1.5 1.7h7.9a1.7 1.7 0 0 1 1.7 1.7v8.4a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V6.2z" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="5.5" y="5.5" width="7" height="7" rx="1" />
      <path d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" />
    </svg>
  );
}

export function publicFilePath(name: string) {
  return `/files/${encodeURIComponent(name)}`;
}

function FolderButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" className="is-folder" onClick={onClick}>
      <FolderIcon />
      <span>{name}</span>
    </button>
  );
}

export function FileBrowser({
  files,
  folders,
  value,
  canDelete,
  onChange,
  onFiles,
  onFolders,
  startFolderId = "",
  uploadFolderId = "",
  kind = "image",
}: {
  files: LibraryFile[];
  folders: LibraryFolder[];
  value: string;
  canDelete: boolean;
  onChange: (id: string) => void;
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
  startFolderId?: string;
  uploadFolderId?: string;
  kind?: "image" | "font" | "library" | "video";
}) {
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [folderId, setFolderId] = useState("");
  const [view, setView] = useState<"grid" | "list">("list");
  const [selected, setSelected] = useState(value);
  const [naming, setNaming] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [copied, setCopied] = useState(false);
  const [version, setVersion] = useState(0);
  const [details, setDetails] = useState<{ id: string; width: number; height: number; bytes: number } | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; name: string; pages: string[] } | null>(null);
  useEffect(() => {
    const saved = localStorage.getItem(FOLDER_KEY) || "";
    const savedView = localStorage.getItem(VIEW_KEY);
    const pinned = startFolderId && folders.some((folder) => folder.id === startFolderId) ? startFolderId : "";
    setFolderId(pinned || (saved && folders.some((folder) => folder.id === saved) ? saved : ""));
    if (savedView === "list" || savedView === "grid") setView(savedView);
    setReady(true);
  }, [folders, startFolderId]);
  function openFolder(id: string) {
    setFolderId(id);
    localStorage.setItem(FOLDER_KEY, id);
    setQuery("");
    setConfirm(null);
    setSelected((currentId) => {
      const file = files.find((item) => item.id === currentId);
      return file && (file.folderId || "") === id ? currentId : "";
    });
  }
  function chooseView(next: "grid" | "list") {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  }
  const needle = query.trim().toLowerCase();
  const childFolders = folders.filter((folder) => folder.parentId === folderId && folder.name.toLowerCase().includes(needle));
  const shown = files.filter((file) => (file.folderId || "") === folderId && file.name.toLowerCase().includes(needle) && (kind !== "font" || file.name.toLowerCase().endsWith(".woff2")) && (kind !== "video" || (file.mime || "").startsWith("video/") || /\.(mp4|webm)$/i.test(file.name)));
  const current = shown.find((file) => file.id === selected);
  useEffect(() => {
    if (!current) return;
    let cancel = false;
    imageDetailsAction(current.id).then((result) => {
      if (cancel || "error" in result) return;
      setDetails({ id: current.id, width: result.width, height: result.height, bytes: result.bytes });
    });
    return () => { cancel = true; };
  }, [current?.id, version]);
  async function upload(list: FileList | null) {
    const file = list?.[0];
    if (!file) return;
    setPending(true);
    setError("");
    const result = await uploadLibraryFile(file, files, uploadFolderId || folderId, kind);
    setPending(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    onFiles(result.files);
    setSelected(result.id);
    if (uploadFolderId) setFolderId(uploadFolderId);
  }
  async function createFolder() {
    const result = await createFolderAction(folderName, folderId);
    if ("error" in result) {
      setError(result.error || "The folder was not created.");
      return;
    }
    onFolders([...folders, { id: result.id, name: result.name, parentId: result.parentId }]);
    setFolderName("");
    setNaming(false);
    openFolder(result.id);
  }
  async function move(nextFolder: string) {
    if (!current) return;
    const result = await moveImageAction(current.id, nextFolder);
    if ("error" in result) {
      setError(result.error || "The image was not moved.");
      return;
    }
    onFiles(files.map((file) => file.id === current.id ? { ...file, folderId: nextFolder } : file));
    setSelected("");
  }
  async function askDelete() {
    if (!current) return;
    const usage = await imageUsageAction(current.id);
    if ("error" in usage && usage.error) {
      setError(usage.error);
      return;
    }
    setConfirm({ id: current.id, name: current.name, pages: usage.pages });
  }
  async function remove() {
    if (!confirm) return;
    const result = await deleteImageAction(confirm.id);
    if ("error" in result) {
      setError(result.error || "The image was not deleted.");
      setConfirm(null);
      return;
    }
    onFiles(files.filter((file) => file.id !== confirm.id));
    if (selected === confirm.id) setSelected("");
    setConfirm(null);
  }
  async function swap(list: FileList | null) {
    const file = list?.[0];
    if (!file || !current) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`Files must be ${MAX_UPLOAD_LABEL} or smaller.`);
      return;
    }
    setPending(true);
    setError("");
    const form = new FormData();
    form.set("file", file);
    form.set("id", current.id);
    const result = await replaceImageAction(form);
    setPending(false);
    if ("error" in result) {
      setError(result.error || "The image was not replaced.");
      return;
    }
    onFiles(files.map((item) => item.id === current.id ? { ...item, bytes: result.bytes } : item));
    setVersion(Date.now());
  }
  async function copyUrl() {
    if (!current) return;
    const url = `${window.location.origin}${publicFilePath(current.name)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("The public URL was not copied.");
    }
  }
  const crumbs = trail(folderId, folders);
  const detail = details && current && details.id === current.id ? details : null;
  const publicUrl = current ? publicFilePath(current.name) : "";
  const folderChoices = [...folders].sort((a, b) => folderLabel(a, folders).localeCompare(folderLabel(b, folders)));
  if (!ready) return <div className="file-browser-wrap" aria-busy="true" />;
  return (
    <div className="file-browser-wrap">
      <div className="file-tools">
        <input type="search" aria-label={kind === "font" ? "Find a font" : kind === "library" ? "Find a file" : "Find an image"} placeholder={kind === "font" ? "Find a font" : kind === "library" ? "Find a file" : "Find an image"} value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="file-view-toggle" role="group" aria-label="File view">
          <button type="button" aria-pressed={view === "grid"} onClick={() => chooseView("grid")}>Thumbnails</button>
          <button type="button" aria-pressed={view === "list"} onClick={() => chooseView("list")}>List</button>
        </div>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {confirm ? (
        <div className="file-confirm" role="alertdialog" aria-label="Delete image">
          <div className="file-confirm-body">
            <Picture id={confirm.id} />
            <div>
              <p>Delete {confirm.name}?</p>
              {confirm.pages.length ? <p>This image is used on {confirm.pages.join(", ")}. Deleting it removes the image from those pages.</p> : null}
            </div>
          </div>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={() => setConfirm(null)}>Cancel</button>
            <button type="button" className="dialog-primary" onClick={remove}>Delete</button>
          </p>
        </div>
      ) : null}
      <div className={view === "list" ? "file-browser-list" : "file-browser-grid"}>
        <div className="file-main">
          <div className="file-add">
            {naming ? (
              <span className="folder-name">
                <input aria-label="Folder name" value={folderName} onChange={(event) => setFolderName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); createFolder(); } }} />
                <button type="button" className="dialog-secondary file-add-action" onClick={createFolder}>Create</button>
              </span>
            ) : <button type="button" className="dialog-secondary file-add-action" onClick={() => setNaming(true)}>New folder</button>}
            <label className="dialog-upload file-add-action">
              {pending ? "Uploading" : (kind === "font" ? "Upload font" : kind === "video" ? "Upload video" : kind === "library" ? "Upload" : "Upload image")}
              <input accept={kind === "font" ? FONT_ACCEPT : kind === "video" ? VIDEO_ACCEPT : kind === "library" ? FILE_ACCEPT : IMAGE_ACCEPT} type="file" disabled={pending} onChange={(event) => { upload(event.target.files); event.currentTarget.value = ""; }} />
            </label>
            <span className="file-help">
              <button type="button" className="file-help-button" aria-label={kind === "font" ? "Font upload help" : kind === "video" ? "Video upload help" : kind === "library" ? "File upload help" : "Image upload help"}>?</button>
              <span className="file-help-tip" role="tooltip">{kind === "font" ? "WOFF2. The file name is the font name." : kind === "video" ? "MP4 or WebM." : kind === "library" ? "JPG, PNG, WebP, SVG, PDF, WOFF2, MP4, and WebM. A PDF stays private. A video is public." : "JPG, PNG, WebP, and SVG."} Files must be {MAX_UPLOAD_LABEL} or smaller. A larger file is not uploaded.</span>
            </span>
          </div>
          <p className="file-crumbs">
            <button type="button" onClick={() => openFolder("")}>Files</button>
            {crumbs.map((folder) => (
              <span key={folder.id}> / <button type="button" onClick={() => openFolder(folder.id)}>{folder.name}</button></span>
            ))}
          </p>
          {view === "grid" ? (
            <ul className="file-browser">
              {childFolders.map((folder) => (
                <li key={folder.id}><FolderButton name={folder.name} onClick={() => openFolder(folder.id)} /></li>
              ))}
              {shown.map((file) => (
                <li key={file.id}>
                  <button type="button" className={file.id === selected ? "is-selected" : ""} onClick={() => setSelected(file.id)}>
                    <Picture id={file.id} version={version} mark={fileMark(file)} />
                    <span>{file.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="file-rows">
              {childFolders.map((folder) => (
                <li key={folder.id}><FolderButton name={folder.name} onClick={() => openFolder(folder.id)} /></li>
              ))}
              {shown.map((file) => (
                <li key={file.id}>
                  <button type="button" className={file.id === selected ? "is-selected" : ""} onClick={() => setSelected(file.id)}>
                    <Picture id={file.id} version={version} mark={fileMark(file)} />
                    <span>{file.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!childFolders.length && !shown.length ? <p className="file-empty">{needle ? "Nothing in this folder matches." : "This folder is empty."}</p> : null}
        </div>
        {view === "list" ? (
          <aside className="file-side-preview">
            {current ? <Picture id={current.id} large version={version} mark={fileMark(current)} /> : <span className="file-preview is-empty">{kind === "library" ? "Select a file" : kind === "video" ? "Select a video" : "Select an image"}</span>}
            <p className="file-name">{current?.name || (kind === "library" ? "No file selected" : kind === "video" ? "No video selected" : "No image selected")}</p>
            {current ? (
              <div className="file-meta">
                <p>{sizeLine(current, detail)}</p>
                <p>{formatBytes(detail?.bytes || current.bytes || 0) || "Size unavailable"}</p>
                {current.visibility ? <p>{current.visibility === "private" ? "Private" : "Public"}</p> : null}
                <p className="file-url"><span>{publicUrl}</span><button type="button" aria-label={copied ? "Copied" : "Copy public URL"} onClick={copyUrl}><CopyIcon /></button></p>
                {kind === "library" ? <p><a href={`/files/${current.id}`}>Open</a></p> : null}
                <label className="dialog-upload">
                  {pending ? "Uploading" : (kind === "font" ? "Swap font" : kind === "video" ? "Swap video" : kind === "library" ? "Swap file" : "Swap image")}
                  <input accept={swapAccept(kind, current)} type="file" disabled={pending} onChange={(event) => { swap(event.target.files); event.currentTarget.value = ""; }} />
                </label>
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>
      <div className="dialog-footer">
        <div className="file-footer-left">
          <label className={current ? "file-move" : "file-move is-idle"}>
            Move to folder
            <select aria-label="Move to folder" value={current?.folderId || ""} disabled={!current} onChange={(event) => move(event.target.value)}>
              <option value="">Files</option>
              {folderChoices.map((folder) => <option key={folder.id} value={folder.id}>{folderLabel(folder, folders)}</option>)}
            </select>
          </label>
          {canDelete ? <button type="button" className="dialog-secondary" disabled={!current} onClick={askDelete}>Delete</button> : null}
        </div>
        {kind === "library" ? null : <button type="button" className="dialog-primary" disabled={!current} onClick={() => current && onChange(current.id)}>{kind === "font" ? "Add font" : kind === "video" ? "Add video" : "Add Image"}</button>}
      </div>
    </div>
  );
}

export function FilePicker({
  files,
  folders,
  value,
  canDelete,
  onChange,
  onFiles,
  onFolders,
  startFolderId = "",
  uploadFolderId = "",
  mode = "image",
}: {
  files: LibraryFile[];
  folders: LibraryFolder[];
  value: string;
  canDelete: boolean;
  onChange: (id: string) => void;
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
  startFolderId?: string;
  uploadFolderId?: string;
  mode?: "image" | "video";
}) {
  const [open, setOpen] = useState(false);
  const selected = files.find((file) => value === file.id || value.includes(file.id));
  return (
    <div className="file-picker">
      <div className="file-chosen">
        {selected ? <Picture id={selected.id} mark={mode === "video" ? "Video" : ""} /> : <span className="file-thumb file-thumb-empty" aria-hidden="true" />}
        <div>
          <p className="file-name">{selected ? selected.name : mode === "video" ? "No video selected" : "No image selected"}</p>
          <p className="file-actions">
            <button type="button" className="file-action" onClick={() => setOpen(true)}>{selected ? "Change" : "Browse"}</button>
            {value ? <button type="button" className="file-action" onClick={() => onChange("")}>Remove</button> : null}
          </p>
        </div>
      </div>
      {open ? (
        <EditorDialog title="Files" files onClose={() => setOpen(false)}>
          <FileBrowser
            files={files}
            folders={folders}
            value={selected?.id || ""}
            canDelete={canDelete}
            onFiles={onFiles}
            onFolders={onFolders}
            startFolderId={startFolderId}
            uploadFolderId={uploadFolderId}
            kind={mode}
            onChange={(id) => { onChange(id); setOpen(false); }}
          />
        </EditorDialog>
      ) : null}
    </div>
  );
}
