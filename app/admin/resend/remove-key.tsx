"use client";

import { ConfirmControl } from "@/components/ConfirmModal";

function Pause() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M4.2 2.2h2.4v11.6H4.2V2.2Zm5.2 0h2.4v11.6H9.4V2.2Z" />
    </svg>
  );
}

function Play() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M4.2 2.4v11.2L13.2 8 4.2 2.4Z" />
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

function Paid() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M8 1.2a6.8 6.8 0 1 0 0 13.6A6.8 6.8 0 0 0 8 1.2Zm.7 2.3v1.05a2.4 2.4 0 0 1 1.7 1.4H9.1a1.2 1.2 0 0 0-1.1-.7c-.7 0-1.1.35-1.1.8 0 .4.3.65 1.25.9l.55.15c1.4.35 2.2.95 2.2 2.05 0 1.05-.8 1.8-2 2.05V12H7.5v-1.1a2.5 2.5 0 0 1-1.85-1.5h1.35c.15.45.5.75 1.15.75.7 0 1.1-.35 1.1-.8 0-.4-.35-.65-1.3-.9l-.55-.15c-1.35-.35-2.15-.95-2.15-2.05 0-1 .75-1.75 1.9-2V3.5h1.2Z" />
    </svg>
  );
}

const ICONS = { pause: Pause, play: Play, trash: Trash, paid: Paid };

export function ConfirmResendButton({
  action,
  label,
  question,
  confirmLabel,
  danger = false,
  tone,
  icon,
}: {
  action: (formData: FormData) => void | Promise<void>;
  label: string;
  question: string;
  confirmLabel?: string;
  danger?: boolean;
  tone?: "danger-outline";
  icon?: keyof typeof ICONS;
}) {
  const className = icon
    ? `table-icon${icon === "trash" ? " is-delete" : ""}`
    : tone === "danger-outline" ? "danger-outline" : danger ? "danger" : undefined;
  const Mark = icon ? ICONS[icon] : null;
  return (
    <ConfirmControl
      action={action}
      label={label}
      question={question}
      confirmLabel={confirmLabel || label}
      className={className}
      confirmClassName={danger ? "danger" : icon ? undefined : className}
      danger={danger}
      trigger={Mark ? (open) => (
        <button type="button" className={className} aria-label={label} onClick={open}>
          <Mark />
          <span className="table-icon-tip" role="tooltip">{label}</span>
        </button>
      ) : undefined}
    />
  );
}
