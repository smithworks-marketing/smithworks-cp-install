"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { sendHelpRequestAction } from "@/app/get-help/actions";
import { HELP_REQUEST_TYPES, type HelpRequestType } from "@/lib/help-request-kind";
import { helpButtonPlace } from "@/lib/help-button";

const HELP_COPY: Record<HelpRequestType, { kicker: string; heading: string; body: string; placeholder: string }> = {
  Feedback: {
    kicker: "Feedback",
    heading: "Tell Smithworks what would make this site easier to use.",
    body: "Something confusing, something broken, something missing, or an idea. Smithworks reads every note.",
    placeholder: "What were you trying to do and what got in the way?",
  },
  "Feature Request": {
    kicker: "Feature request",
    heading: "Tell Smithworks what you want this site to do.",
    body: "A missing tool, a change to something already here, or an idea. Smithworks reads every note.",
    placeholder: "What should this site do, and where would you use it?",
  },
  Support: {
    kicker: "Support",
    heading: "Tell Smithworks what you need help with.",
    body: "Something that is stuck, unclear, or not working the way you expected. Smithworks reads every note.",
    placeholder: "What were you trying to do, and where did it stop?",
  },
};

function pageLabel(pathname: string) {
  if (!pathname || pathname === "/") return "Home";
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "dashboard") return "Home";
  const last = parts[parts.length - 1] || "this page";
  const word = /^[0-9a-f-]{8,}$/i.test(last) && parts.length > 1 ? parts[parts.length - 2] : last;
  return word.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function GetHelp({ place = "right" }: { place?: string }) {
  const buttonPlace = helpButtonPlace(place);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<HelpRequestType>("Feedback");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState("");
  const [label, setLabel] = useState("this page");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const copy = HELP_COPY[type];
  useEffect(() => {
    function openFromMenu() {
      setSent(false);
      setError("");
      setOpen(true);
    }
    window.addEventListener("swcp-open-help", openFromMenu);
    return () => window.removeEventListener("swcp-open-help", openFromMenu);
  }, []);
  useEffect(() => {
    if (!open) return;
    setPage(window.location.href);
    setLabel(pageLabel(window.location.pathname));
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const node = panel.current;
    const previous = document.body.style.paddingBottom;
    const observer = node ? new ResizeObserver(() => {
      document.body.style.paddingBottom = `${node.offsetHeight}px`;
    }) : null;
    if (node && observer) observer.observe(node);
    return () => {
      document.removeEventListener("keydown", onKey);
      observer?.disconnect();
      document.body.style.paddingBottom = previous;
    };
  }, [open]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !message.trim()) return;
    setPending(true);
    setError("");
    const result = await sendHelpRequestAction(new FormData(event.currentTarget));
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSent(true);
    setMessage("");
  }
  return (
    <>
      {open || buttonPlace === "hidden" ? null : (
        <button type="button" className={`get-help-button${buttonPlace === "left" ? " is-left" : ""}`} onClick={() => { setSent(false); setError(""); setOpen(true); }}>Get help</button>
      )}
      {open ? (
        <section ref={panel} className="get-help-panel" role="dialog" aria-modal="true" aria-label="Help us help you">
          <span className="get-help-handle" aria-hidden="true" />
          <div className="get-help-sheet">
            <div className="get-help-bar">
              <h2>Help us help you</h2>
              <button type="button" className="get-help-close" onClick={() => setOpen(false)} aria-label="Close">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className="get-help-columns">
              <div className="get-help-about">
                <p className="get-help-kicker">{copy.kicker}</p>
                <h3>{copy.heading}</h3>
                <p>{copy.body}</p>
                <small>The note includes the page you sent it from: {label}.</small>
              </div>
              <div className="get-help-write">
                {sent ? (
                  <div className="get-help-thanks" role="status">
                    <h3>Thank you. Smithworks has this note.</h3>
                    <button type="button" className="get-help-again" onClick={() => { setSent(false); setError(""); }}>Send another note</button>
                  </div>
                ) : (
                  <form onSubmit={submit}>
                    <label htmlFor="get-help-type">What is this?</label>
                    <select id="get-help-type" name="type" value={type} onChange={(event) => setType(event.target.value as HelpRequestType)}>
                      {HELP_REQUEST_TYPES.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                    <label className="get-help-note-label" htmlFor="get-help-message">Message</label>
                    <textarea id="get-help-message" name="message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={4000} placeholder={copy.placeholder} required />
                    <input type="hidden" name="page" value={page} />
                    <button type="submit" className="get-help-send" disabled={pending || !message.trim()}>{pending ? "Sending" : "Send feedback"}</button>
                    {error ? <p className="error">{error}</p> : null}
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
