"use client";

import { useState, type ReactNode, type SyntheticEvent } from "react";
import { EditorDialog } from "@/components/EditorDialog";
import { PopupTip, popupPlace } from "@/components/PopupTip";

function Pencil() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M11.2 1.3a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L6.2 13.3 2 14.4l1.1-4.2 8.1-8.9Zm.7 1.4-8 8 .2 1.2 1.2.2 8-8-1.4-1.4Z" />
    </svg>
  );
}

function Trash() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M6 1.2h4l.4 1.3H14V4H2V2.5h3.6L6 1.2ZM3.2 5h9.6l-.7 9.2H3.9L3.2 5Z" />
    </svg>
  );
}

function ArchiveBox() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d="M1.5 2.2h13v2.4h-13V2.2Zm1 3.4h11V13.2h-11V5.6Zm3.2 2h4.6v1.4H5.7V7.6Z" />
    </svg>
  );
}

const ICON_NAME = { edit: "Edit", delete: "Delete", archive: "Archive" } as const;

export function TableIcon({
  kind,
  label,
  href,
  onClick,
  type = "button",
  name,
  value,
}: {
  kind: "edit" | "delete" | "archive";
  label: string;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  name?: string;
  value?: string;
}) {
  const [place, setPlace] = useState<ReturnType<typeof popupPlace> | null>(null);
  function show(event: SyntheticEvent<HTMLElement>) {
    setPlace(popupPlace(event.currentTarget.getBoundingClientRect()));
  }
  const className = `table-icon${kind === "delete" ? " is-delete" : ""}${kind === "archive" ? " is-archive" : ""}`;
  const icon = kind === "edit" ? <Pencil /> : kind === "archive" ? <ArchiveBox /> : <Trash />;
  const tip = <PopupTip text={ICON_NAME[kind]} place={place} />;
  if (href) {
    return <a className={className} href={href} aria-label={label} onMouseEnter={show} onMouseLeave={() => setPlace(null)} onFocus={show} onBlur={() => setPlace(null)}>{icon}{tip}</a>;
  }
  return <button type={type} className={className} aria-label={label} name={name} value={value} onClick={onClick} onMouseEnter={show} onMouseLeave={() => setPlace(null)} onFocus={show} onBlur={() => setPlace(null)}>{icon}{tip}</button>;
}

export function TableDeleteConfirm({
  label,
  title,
  message,
  action,
  children,
}: {
  label: string;
  title: string;
  message: string;
  action: (form: FormData) => void | Promise<void>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TableIcon kind="delete" label={label} onClick={() => setOpen(true)} />
      {open ? (
        <EditorDialog title={title} onClose={() => setOpen(false)}>
          <p>{message}</p>
          <form action={action} className="actions">
            {children}
            <button type="button" className="dialog-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="dialog-primary">Delete</button>
          </form>
        </EditorDialog>
      ) : null}
    </>
  );
}
