"use client";

import { useRef, useState, type ReactNode } from "react";
import { EditorDialog } from "@/components/EditorDialog";
import { Group } from "@/components/ModuleGroup";
import { FileBrowser, FilePicker, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import { fontChoices, fontLoadKey, siteFontFaces, type FontFace } from "@/lib/fonts";
import { GRADIENT_DIRECTIONS, normalizeHex, readGradient, writeGradient } from "@/lib/gradient";
import { themeValue, type ThemeField, type ThemeGroup } from "@/lib/theme-style";

export const THEME_GROUP_IDS: Record<string, string> = {
  "Brand Kit": "brand",
  Colors: "colors",
  Typography: "typography",
  "Buttons and Inputs": "buttons",
  Forms: "forms",
  Containers: "containers",
  "Padding and Spacers": "padding",
  Misc: "misc",
  "SW Theme Settings": "theme-settings",
  "SW Button Overrides": "button-overrides",
};

export const THEME_GROUP_LABELS: Record<string, string> = {
  "Buttons and Inputs": "Buttons & Inputs",
  "Padding and Spacers": "Padding & Spacers",
};

export function themeGroupId(name: string) {
  return THEME_GROUP_IDS[name] || name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function themeGroupLabel(name: string) {
  return THEME_GROUP_LABELS[name] || name;
}

function FieldHelp({ label, text }: { label: string; text: string }) {
  return (
    <span className="file-help">
      <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
      <span className="file-help-tip" role="tooltip">{text}</span>
    </span>
  );
}

function FieldHeading({ id, label, help, children }: { id?: string; label: string; help?: string; children?: ReactNode }) {
  return (
    <div className="field-label">
      <label htmlFor={id}>{children}{label}</label>
      {help ? <FieldHelp label={label} text={help} /> : null}
    </div>
  );
}

function shown(field: ThemeField, stored: Record<string, string>) {
  const value = themeValue(field, stored);
  return field.type === "number" ? value.replace(/[a-z%]+$/i, "") : value;
}

function displayLabel(title: string, field: ThemeField) {
  const slash = field.label.indexOf(" / ");
  const rest = slash >= 0 ? field.label.slice(slash + 3) : field.label;
  return rest.startsWith(`${title} `) ? rest.slice(title.length + 1) : rest;
}

function GradientControl({ field, value }: { field: ThemeField; value: string }) {
  const parsed = readGradient(value) ?? { direction: "to bottom", colors: ["#005287", "#000000"] };
  const [direction, setDirection] = useState<string>(parsed.direction);
  const [colors, setColors] = useState(parsed.colors);
  const [edited, setEdited] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const valid = useRef(parsed.colors);
  const written = edited ? writeGradient(direction, valid.current) : value;
  function commit(nextDirection: string, nextColors: string[]) {
    valid.current = nextColors.map((color, index) => normalizeHex(color) || valid.current[index] || "#000000");
    setDirection(nextDirection);
    setColors(nextColors);
    setEdited(true);
    requestAnimationFrame(() => input.current?.dispatchEvent(new Event("input", { bubbles: true })));
  }
  return (
    <div className="gradient-control">
      <input ref={input} type="hidden" name={field.id} value={written} />
      {colors.map((color, index) => {
        const label = colors.length === 2 ? (index === 0 ? "Start" : "End") : `Color ${index + 1}`;
        const picker = normalizeHex(color) || valid.current[index] || "#000000";
        return (
          <div key={label}>
            <span className="gradient-caption">{label}</span>
            <div className="color-custom">
              <input aria-label={`${field.label} ${label} picker`} type="color" value={picker} onChange={(event) => {
                const next = colors.slice();
                next[index] = event.target.value;
                commit(direction, next);
              }} />
              <input aria-label={`${field.label} ${label}`} type="text" value={color} onChange={(event) => {
                const next = colors.slice();
                next[index] = event.target.value;
                commit(direction, next);
              }} />
            </div>
          </div>
        );
      })}
      <div>
        <span className="gradient-caption">Direction</span>
        <select id={`theme-${field.id}`} aria-label={`${field.label} direction`} value={direction} onChange={(event) => commit(event.target.value, colors)}>
          {GRADIENT_DIRECTIONS.map(([item, label]) => <option key={item} value={item}>{label}</option>)}
        </select>
      </div>
    </div>
  );
}

function ColorControl({ field, value }: { field: ThemeField; value: string }) {
  const [hex, setHex] = useState(value);
  const picker = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#005287";
  return (
    <div className="color-custom">
      <input aria-label={`${field.label} picker`} type="color" value={picker} onChange={(event) => setHex(event.target.value)} />
      <input id={`theme-${field.id}`} name={field.id} type="text" value={hex} onChange={(event) => setHex(event.target.value)} />
    </div>
  );
}

function ImageControl({
  field,
  value,
  files,
  folders,
  brandingId,
  canDelete,
  onFiles,
  onFolders,
}: {
  field: ThemeField;
  value: string;
  files: LibraryFile[];
  folders: LibraryFolder[];
  brandingId: string;
  canDelete: boolean;
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
}) {
  const [id, setId] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="hidden" name={field.id} value={id} />
      <FilePicker
        files={files}
        folders={folders}
        value={id}
        canDelete={canDelete}
        startFolderId={brandingId}
        uploadFolderId={brandingId}
        onFiles={onFiles}
        onFolders={onFolders}
        onChange={(next) => {
          setId(next);
          requestAnimationFrame(() => input.current?.dispatchEvent(new Event("input", { bubbles: true })));
        }}
      />
    </>
  );
}

function Control({
  field,
  stored,
  label,
  files,
  folders,
  brandingId,
  canDelete,
  faces,
  onFiles,
  onFolders,
}: {
  field: ThemeField;
  stored: Record<string, string>;
  label: string;
  files: LibraryFile[];
  folders: LibraryFolder[];
  brandingId: string;
  canDelete: boolean;
  faces: FontFace[];
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
}) {
  const value = shown(field, stored);
  const id = `theme-${field.id}`;
  const heading = field.type === "boolean" || field.type === "image" ? label : `${label}${field.suffix ? ` (${field.suffix})` : ""}`;
  return (
    <div>
      {field.type === "boolean" ? (
        <FieldHeading id={id} label={heading} help={field.help}>
          <input id={id} name={field.id} type="checkbox" value="1" defaultChecked={value === "true"} />
        </FieldHeading>
      ) : (
        <>
          <FieldHeading id={field.type === "image" ? undefined : id} label={heading} help={field.help} />
          {field.type === "image" ? <ImageControl field={field} value={value} files={files} folders={folders} brandingId={brandingId} canDelete={canDelete} onFiles={onFiles} onFolders={onFolders} /> : null}
          {field.type === "color" ? <ColorControl field={field} value={value} /> : null}
          {field.type === "gradient" ? <GradientControl field={field} value={value} /> : null}
          {field.type === "choice" && field.options ? (
            <select id={id} name={field.id} defaultValue={value}>
              {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          ) : null}
          {field.type === "font" ? (
            <select id={id} name={field.id} defaultValue={value}>
              {fontChoices(value, faces, stored).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          ) : null}
          {field.type !== "image" && field.type !== "color" && field.type !== "choice" && field.type !== "gradient" && field.type !== "font" ? (
            <input id={id} name={field.id} type={field.type === "number" ? "number" : "text"} defaultValue={value} step={field.type === "number" ? "any" : undefined} />
          ) : null}
        </>
      )}
    </div>
  );
}

type Cluster = { id: string; title: string; fields: ThemeField[] };

function clustersFor(group: ThemeGroup): Cluster[] {
  const clusters: Cluster[] = [];
  const loose: ThemeField[] = [];
  let index = 0;
  while (index < group.fields.length) {
    const field = group.fields[index];
    const slash = field.label.indexOf(" / ");
    const titled = slash > 0 ? field.label.slice(0, slash) : "";
    const opensNext = group.fields[index + 1]?.label.startsWith(`${field.label} / `) ? field.label : "";
    const title = titled || opensNext;
    if (!title) {
      loose.push(field);
      index += 1;
      continue;
    }
    const bucket: ThemeField[] = opensNext ? [field] : [];
    if (opensNext) index += 1;
    while (index < group.fields.length && group.fields[index].label.startsWith(`${title} / `)) {
      bucket.push(group.fields[index]);
      index += 1;
    }
    clusters.push({ id: `${themeGroupId(group.name)}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, title, fields: bucket });
  }
  if (loose.length) {
    const title = group.name === "Typography" ? "Base" : group.name === "Colors" ? "Theme colors" : group.name === "Buttons and Inputs" ? "Button" : "Settings";
    clusters.unshift({ id: `${themeGroupId(group.name)}-base`, title, fields: loose });
  }
  return clusters;
}

function FontRoster({ faces, files, folders, fontsId, stored, canDelete, onFiles, onFolders }: {
  faces: FontFace[];
  files: LibraryFile[];
  folders: LibraryFolder[];
  fontsId: string;
  stored: Record<string, string>;
  canDelete: boolean;
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const themeFaces = [...new Map(faces.filter((face) => face.source === "theme").map((face) => [face.family, face])).values()];
  const siteFaces = siteFontFaces(files);
  return (
    <div className="font-roster">
      <p className="font-intro">
        The file name is the font name.
        <FieldHelp label="Fonts" text="Turn off a theme font when it will not be used. The page requests a file only when a field uses that name and that theme font is on. Sans-serif, serif, monospace, and the system fonts have no file." />
      </p>
      {themeFaces.length ? (
        <ul>
          {themeFaces.map((face) => (
            <li key={face.family}>
              <label>
                <input type="checkbox" name={fontLoadKey(face.family)} value="1" defaultChecked={stored[fontLoadKey(face.family)] !== "false"} />
                Load {face.family}
              </label>
              <span>Theme font</span>
            </li>
          ))}
        </ul>
      ) : null}
      {siteFaces.length ? (
        <ul>
          {siteFaces.map((face) => (
            <li key={face.fileId || face.family}>
              <span>{face.family}</span>
              <span>Site font</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="file-actions"><button type="button" className="file-action" onClick={() => setOpen(true)}>Add a font</button></p>
      {open ? (
        <EditorDialog title="Fonts" files onClose={() => setOpen(false)}>
          <FileBrowser
            files={files}
            folders={folders}
            value=""
            canDelete={canDelete}
            kind="font"
            startFolderId={fontsId}
            uploadFolderId={fontsId}
            onFiles={onFiles}
            onFolders={onFolders}
            onChange={() => setOpen(false)}
          />
        </EditorDialog>
      ) : null}
    </div>
  );
}

function ClusterFields({
  cluster,
  stored,
  files,
  folders,
  brandingId,
  canDelete,
  faces,
  onFiles,
  onFolders,
}: {
  cluster: Cluster;
  stored: Record<string, string>;
  files: LibraryFile[];
  folders: LibraryFolder[];
  brandingId: string;
  canDelete: boolean;
  faces: FontFace[];
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
}) {
  const advancedAt = cluster.fields.findIndex((field) => field.id.includes("advanced_settings") || field.label.endsWith("Advanced settings"));
  const shared = {
    stored, files, folders, brandingId, canDelete, faces, onFiles, onFolders,
  };
  const render = (field: ThemeField) => (
    <Control key={field.id} field={field} label={displayLabel(cluster.title, field)} {...shared} />
  );
  if (advancedAt < 0) return <>{cluster.fields.map(render)}</>;
  const lead = cluster.fields.slice(0, advancedAt);
  const toggle = cluster.fields[advancedAt];
  const rest = cluster.fields.slice(advancedAt + 1);
  const extra = rest.filter((field) => /line height|letter spacing|margin|responsive|minimum|maximum/i.test(field.label));
  const visible = rest.filter((field) => !extra.includes(field));
  return (
    <>
      {lead.map(render)}
      <Advanced field={toggle} label={displayLabel(cluster.title, toggle)} initial={shown(toggle, stored) === "true"}>
        {extra.map(render)}
      </Advanced>
      {visible.map(render)}
    </>
  );
}

function Advanced({ field, label, initial, children }: { field: ThemeField; label: string; initial: boolean; children: ReactNode }) {
  const [on, setOn] = useState(initial);
  return (
    <>
      <label htmlFor={`theme-${field.id}`}>
        <input id={`theme-${field.id}`} name={field.id} type="checkbox" value="1" checked={on} onChange={(event) => setOn(event.target.checked)} /> {label}
      </label>
      <div hidden={!on}>{children}</div>
    </>
  );
}

export function ThemeGroupFields({
  group,
  stored,
  files,
  folders,
  brandingId,
  fontsId,
  canDelete,
  faces,
  onFiles,
  onFolders,
}: {
  group: ThemeGroup;
  stored: Record<string, string>;
  files: LibraryFile[];
  folders: LibraryFolder[];
  brandingId: string;
  fontsId: string;
  canDelete: boolean;
  faces: FontFace[];
  onFiles: (files: LibraryFile[]) => void;
  onFolders: (folders: LibraryFolder[]) => void;
}) {
  const clusters = clustersFor(group);
  const shared = { stored, files, folders, brandingId, canDelete, faces, onFiles, onFolders };
  const fonts = group.name === "Typography" ? <FontRoster faces={faces} files={files} folders={folders} fontsId={fontsId} stored={stored} canDelete={canDelete} onFiles={onFiles} onFolders={onFolders} /> : null;
  if (clusters.length === 1) return <>{fonts}<ClusterFields cluster={clusters[0]} {...shared} /></>;
  return (
    <>
      {fonts}
      {clusters.map((cluster) => (
        <Group key={cluster.id} id={cluster.id} title={cluster.title} help={cluster.title === "Theme colors" && group.name === "Colors" ? "Used for buttons, text, and backgrounds. These are also the font colors in the rich text editor." : undefined}>
          <ClusterFields cluster={cluster} {...shared} />
        </Group>
      ))}
    </>
  );
}
