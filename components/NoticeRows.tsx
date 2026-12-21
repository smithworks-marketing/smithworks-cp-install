"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { faCircleXmark, faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import { noticeFocusAfterRead, noticePageFocus, type NoticeButton } from "@/lib/announcements";
import { FitPages } from "@/components/FitPages";
import { buttonClass } from "@/lib/hero";

export type NoticeView = {
  id: string;
  title: string;
  summary: string;
  date: string;
  unread: boolean;
  detail: string;
  buttons: NoticeButton[];
};

export function NoticeRows({ notices, preview = false, expanded = false }: { notices: NoticeView[]; preview?: boolean; expanded?: boolean }) {
  const [open, setOpen] = useState<NoticeView | null>(null);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [focus, setFocus] = useState({ index: noticePageFocus(notices.map((notice) => notice.unread)), token: 1 });
  if (!notices.length) return null;
  function unreadNow(id: string, unread: boolean) {
    return id in overrides ? overrides[id] : unread;
  }
  function setRead(id: string, unread: boolean) {
    if (!id) return;
    const index = notices.findIndex((notice) => notice.id === id);
    if (!unread && index >= 0) {
      const flags = notices.map((notice) => unreadNow(notice.id, notice.unread));
      flags[index] = false;
      const next = noticeFocusAfterRead(flags, index);
      if (next !== null) setFocus((current) => ({ index: next, token: current.token + 1 }));
    }
    setOverrides((current) => ({ ...current, [id]: unread }));
    if (preview) return;
    const body = new FormData();
    body.set("id", id);
    body.set("state", unread ? "unread" : "read");
    fetch("/announce/read", { method: "POST", body, headers: { accept: "application/json" } }).catch(() => {});
  }
  const cards = notices.map((notice) => {
    const more = Boolean(notice.detail.trim() || notice.buttons.length);
    const unread = notice.id in overrides ? overrides[notice.id] : notice.unread;
    return (
      <li key={notice.id || notice.title} className={unread ? "notice-row is-unread" : "notice-row"}>
        <ReadMark unread={unread} preview={preview || !notice.id} onToggle={() => setRead(notice.id, !unread)} />
        <div className="notice-copy">
          {notice.date ? <p className="notice-date">{notice.date}</p> : null}
          <p className="notice-title">{notice.title}</p>
          {notice.summary ? <p className="notice-summary">{notice.summary}</p> : null}
          {more && expanded ? <NoticeSheet notice={notice} /> : null}
          {more && !expanded && preview ? <span className="notice-more">Read more</span> : null}
          {more && !preview ? <button type="button" className="notice-more" onClick={() => { setOpen(notice); if (unread) setRead(notice.id, false); }}>Read more</button> : null}
        </div>
      </li>
    );
  });
  return (
    <>
      <FitPages items={cards} label="Notices" listClass="notice-list" arrows focus={focus} />
      {open ? <NoticeDialog notice={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function ReadMark({ unread, preview, onToggle }: { unread: boolean; preview: boolean; onToggle: () => void }) {
  const label = unread ? "Unread. Mark read" : "Read. Mark unread";
  const mark = unread ? <Mark icon={faEye} /> : <Mark icon={faEyeSlash} />;
  if (preview) return <span className={unread ? "notice-eye is-unread" : "notice-eye"} title={unread ? "Unread" : "Read"}><span className="visually-hidden">{label}</span>{mark}</span>;
  return <button type="button" className={unread ? "notice-eye is-unread" : "notice-eye"} title={unread ? "Unread" : "Read"} aria-label={label} aria-pressed={unread ? "false" : "true"} onClick={onToggle}>{mark}</button>;
}

function Mark({ icon }: { icon: IconDefinition }) {
  const [width, height, , , path] = icon.icon;
  const d = Array.isArray(path) ? path.join(" ") : String(path);
  return <svg className="sw-btn-icon" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false"><path fill="currentColor" d={d} /></svg>;
}

function NoticeSheet({ notice }: { notice: NoticeView }) {
  return (
    <div className="notice-sheet">
      <p className="notice-sheet-label">Read more</p>
      {notice.detail ? <div className="notice-sheet-body" dangerouslySetInnerHTML={{ __html: notice.detail }} /> : null}
      {notice.buttons.length ? (
        <p className="notice-sheet-actions">
          {notice.buttons.map((button) => <span key={`${button.href}-${button.text}`} className={buttonClass(button.style, "default")}>{button.text}</span>)}
        </p>
      ) : null}
    </div>
  );
}

function NoticeDialog({ notice, onClose }: { notice: NoticeView; onClose: () => void }) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="notice-modal" role="dialog" aria-modal="true" aria-label={notice.title}>
      <button type="button" className="notice-backdrop" aria-label="Close" onClick={onClose} />
      <div className="notice-dialog">
        <div className="notice-dialog-bar">
          <strong>{notice.title}</strong>
          <button type="button" className="notice-close" aria-label="Close" onClick={onClose}><Mark icon={faCircleXmark} /></button>
        </div>
        {notice.detail ? <div className="notice-dialog-body" dangerouslySetInnerHTML={{ __html: notice.detail }} /> : null}
        {notice.buttons.length ? (
          <p className="notice-dialog-actions">
            {notice.buttons.map((button) => <a key={`${button.href}-${button.text}`} className={buttonClass(button.style, "default")} href={button.href}>{button.text}</a>)}
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
