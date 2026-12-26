"use client";

import { useEffect, useState } from "react";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { EditorDialog } from "@/components/EditorDialog";
import { filePreview, uploadLibraryFile } from "@/components/FilePicker";
import { LETTER_ICON } from "@/lib/dashboard-layout";
import { BUTTON_ICONS } from "@/lib/icons";
import { uploadKind } from "@/lib/upload-kind";

type Place = "left" | "right" | "replace";
type Drawn = { id: string; label: string; width: number; height: number; path: string };

const ICON_ACCEPT = "image/png,.png,image/svg+xml,.svg";
const remembered = new Map<string, Drawn>();

function placeOf(iconOnly: boolean, iconSide: "left" | "right"): Place {
  if (iconOnly) return "replace";
  return iconSide === "right" ? "right" : "left";
}

function drawnFrom(icon: IconDefinition, id: string, label: string): Drawn {
  const [width, height, , , path] = icon.icon;
  return { id, label, width, height, path: Array.isArray(path) ? path.join(" ") : path };
}

function knownIcon(id: string) {
  const found = BUTTON_ICONS.find((icon) => icon.id === id);
  return found ? drawnFrom(found.icon, found.id, found.label) : remembered.get(id) || null;
}

const COMMON = BUTTON_ICONS.map((icon) => drawnFrom(icon.icon, icon.id, icon.label));

function Glyph({ icon }: { icon: Drawn }) {
  return (
    <svg className="sw-btn-icon" viewBox={`0 0 ${icon.width} ${icon.height}`} aria-hidden="true" focusable="false">
      <path fill="currentColor" d={icon.path} />
    </svg>
  );
}

export function MenuIcon({ id, mark = "" }: { id: string; mark?: string }) {
  const known = knownIcon(id);
  const fileId = /^file:[A-Za-z0-9_-]{8,64}$/.test(id) ? id.slice(5) : "";
  const [icon, setIcon] = useState<Drawn | null>(known);
  useEffect(() => {
    if (known || fileId || !id || id === LETTER_ICON) return;
    let live = true;
    fetch(`/admin/icon?id=${encodeURIComponent(id)}`)
      .then((response) => response.json())
      .then((data: { icon?: Drawn | null }) => {
        if (!live || !data.icon) return;
        remembered.set(data.icon.id, data.icon);
        setIcon(data.icon);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id, fileId, known]);
  if (id === LETTER_ICON) return <span className="dashboard-icon-mark" aria-hidden="true">{mark.trim().slice(0, 1) || "A"}</span>;
  if (fileId) return <img className="sw-btn-icon" src={`/files/${fileId}?inline=1&w=64`} alt="" />;
  if (!icon) return null;
  return <Glyph icon={icon} />;
}

export function IconDialog({
  iconId,
  iconSide,
  iconOnly,
  chooseOnly = false,
  letter,
  onClose,
  onSave,
}: {
  iconId: string;
  iconSide: "left" | "right";
  iconOnly: boolean;
  chooseOnly?: boolean;
  letter?: string;
  onClose: () => void;
  onSave: (next: { iconId: string; iconSide: "left" | "right"; iconOnly: boolean }) => void;
}) {
  const [matches, setMatches] = useState<Drawn[]>(COMMON);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [chosen, setChosen] = useState(iconId);
  const [place, setPlace] = useState<Place>(placeOf(iconOnly, iconSide));
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<Drawn | null>(knownIcon(iconId));
  const start = placeOf(iconOnly, iconSide);
  const needle = query.trim().toLowerCase();
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      const address = needle ? `/admin/icon?q=${encodeURIComponent(needle)}` : "/admin/icon";
      fetch(address)
        .then((response) => response.json())
        .then((data: { total?: number; icons?: Drawn[]; more?: boolean }) => {
          if (!live) return;
          if (data.total) setTotal(data.total);
          if (!needle) {
            setMatches(COMMON);
            setMore(false);
            return;
          }
          for (const icon of data.icons || []) remembered.set(icon.id, icon);
          setMatches(data.icons || []);
          setMore(Boolean(data.more));
        })
        .catch(() => {});
    }, needle ? 200 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [needle]);
  useEffect(() => {
    const known = knownIcon(chosen);
    if (known || !chosen || chosen.startsWith("file:") || chosen === LETTER_ICON) {
      setPicked(known);
      return;
    }
    let live = true;
    fetch(`/admin/icon?id=${encodeURIComponent(chosen)}`)
      .then((response) => response.json())
      .then((data: { icon?: Drawn | null }) => {
        if (!live || !data.icon) return;
        remembered.set(data.icon.id, data.icon);
        setPicked(data.icon);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [chosen]);
  const fileId = /^file:[A-Za-z0-9_-]{8,64}$/.test(chosen) ? chosen.slice(5) : "";
  const initial = (letter || "").trim().slice(0, 1) || "A";
  const showLetter = letter !== undefined && (!needle || "first letter".includes(needle));
  function save(nextId: string) {
    onSave({
      iconId: nextId,
      iconSide: chooseOnly ? iconSide : place === "right" ? "right" : "left",
      iconOnly: chooseOnly ? iconOnly : place === "replace" && Boolean(nextId),
    });
    onClose();
  }
  async function upload(list: FileList | null) {
    const file = list?.[0];
    if (!file) return;
    const kind = uploadKind(file);
    if (kind !== "png" && kind !== "svg") {
      setError("Upload an SVG or a PNG.");
      return;
    }
    setPending(true);
    setError("");
    const result = await uploadLibraryFile(file, [], "", "image");
    setPending(false);
    if ("error" in result) setError(result.error);
    else setChosen(`file:${result.id}`);
  }
  return (
    <EditorDialog title="Icon" dirty={chosen !== iconId || (!chooseOnly && place !== start)} onClose={onClose}>
      <div className="image-edit">
        {fileId ? (
          <img className="file-preview" src={filePreview(fileId)} alt="" />
        ) : chosen === LETTER_ICON ? (
          <span className="file-preview is-empty icon-preview"><span className="dashboard-icon-mark" aria-hidden="true">{initial}</span></span>
        ) : picked ? (
          <span className="file-preview is-empty icon-preview"><Glyph icon={picked} /></span>
        ) : (
          <span className="file-preview is-empty">No icon selected</span>
        )}
        <p className="file-name">{fileId ? "Uploaded image" : chosen === LETTER_ICON ? "First letter" : picked?.label || "Search the library, upload an SVG or PNG, or use the first letter."}</p>
        {chooseOnly ? null : (
          <>
            <p className="image-align-label">
              Place
              <span className="file-help is-up">
                <button type="button" className="file-help-button" aria-label="Icon place help">?</button>
                <span className="file-help-tip" role="tooltip">Left and right sit beside the words. Replace text shows only the icon. The words stay for screen readers.</span>
              </span>
            </p>
            <div className="icon-place">
              <button type="button" aria-pressed={place === "left"} onClick={() => setPlace("left")}>Left of the text</button>
              <button type="button" aria-pressed={place === "right"} onClick={() => setPlace("right")}>Right of the text</button>
              <button type="button" aria-pressed={place === "replace"} onClick={() => setPlace("replace")}>Replace the text</button>
            </div>
          </>
        )}
        <p className="file-actions">
          <label className="dialog-upload">
            {pending ? "Uploading" : "Upload SVG or PNG"}
            <input accept={ICON_ACCEPT} type="file" disabled={pending} onChange={(event) => { upload(event.target.files); event.currentTarget.value = ""; }} />
          </label>
        </p>
        {error ? <p className="error">{error}</p> : null}
        <label htmlFor="icon-find">Find an icon</label>
        <input id="icon-find" value={query} placeholder={total ? `Search ${total.toLocaleString("en-US")} icons` : "Search icons"} onChange={(event) => setQuery(event.target.value)} />
        <div className="icon-library" role="listbox" aria-label="Icons">
          {showLetter ? (
            <button type="button" className="icon-choice" aria-pressed={chosen === LETTER_ICON} onClick={() => setChosen(LETTER_ICON)}>
              <span className="dashboard-icon-mark" aria-hidden="true">{initial}</span>
              <span>First letter</span>
            </button>
          ) : null}
          {matches.map((icon) => (
            <button type="button" key={icon.id} className="icon-choice" aria-pressed={chosen === icon.id} onClick={() => { remembered.set(icon.id, icon); setChosen(icon.id); setPicked(icon); }}>
              <Glyph icon={icon} />
              <span>{icon.label}</span>
            </button>
          ))}
        </div>
        {more ? <p className="muted">Keep typing to narrow the list.</p> : null}
      </div>
      <p className="actions">
        <button type="button" className="dialog-secondary" onClick={onClose}>Cancel</button>
        {iconId ? <button type="button" className="dialog-secondary" onClick={() => save("")}>Remove icon</button> : null}
        <button type="button" className="dialog-primary" data-dialog-save disabled={!chosen} onClick={() => save(chosen)}>{iconId ? "Save" : "Add icon"}</button>
      </p>
    </EditorDialog>
  );
}
