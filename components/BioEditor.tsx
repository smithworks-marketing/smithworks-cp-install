"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { bioHtml } from "@/lib/profile-text";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

export function BioEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const editor = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState({ bold: false, italic: false, underline: false });
  useEffect(() => {
    const node = editor.current;
    if (!node) return;
    node.innerHTML = bioHtml(value) || "<p><br></p>";
  }, []);
  useEffect(() => {
    const mark = () => {
      const node = editor.current;
      const selection = window.getSelection();
      if (!node || !selection?.anchorNode || !node.contains(selection.anchorNode)) {
        setActive({ bold: false, italic: false, underline: false });
        return;
      }
      setActive({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
      });
    };
    document.addEventListener("selectionchange", mark);
    return () => document.removeEventListener("selectionchange", mark);
  }, []);
  function publish() {
    onChange(bioHtml(editor.current?.innerHTML || ""));
  }
  function run(command: "bold" | "italic" | "underline") {
    editor.current?.focus();
    document.execCommand(command);
    publish();
  }
  function link() {
    editor.current?.focus();
    const current = document.queryCommandValue("createLink");
    const url = window.prompt("Link address", current && current !== "false" ? current : "https://");
    if (url === null) return;
    if (!url.trim()) document.execCommand("unlink");
    else document.execCommand("createLink", false, url.trim());
    publish();
  }
  return (
    <div className="editor summary-editor">
      <div className="editor-bar" role="toolbar" aria-label="Bio formatting" onMouseDown={(event) => event.preventDefault()}>
        <div className="editor-group">
          <button type="button" className="editor-tool" aria-label="Bold" title="Bold" aria-pressed={active.bold || undefined} onClick={() => run("bold")}><Icon><path d="M4.5 2.5h4.2a2.4 2.4 0 0 1 0 4.8H4.5zM4.5 7.3h5a2.6 2.6 0 0 1 0 5.2h-5z" /></Icon></button>
          <button type="button" className="editor-tool" aria-label="Italic" title="Italic" aria-pressed={active.italic || undefined} onClick={() => run("italic")}><Icon><path d="M10 2.5H6.5M9.5 13.5H6M9.2 2.5L6.8 13.5" /></Icon></button>
          <button type="button" className="editor-tool" aria-label="Underline" title="Underline" aria-pressed={active.underline || undefined} onClick={() => run("underline")}><Icon><path d="M4.5 2.5v5a3.5 3.5 0 0 0 7 0v-5M3.5 13.5h9" /></Icon></button>
          <button type="button" className="editor-tool" aria-label="Link" title="Link" onClick={link}><Icon><path d="M6.5 9.5l3-3M7 5.2l.8-.8a2.4 2.4 0 0 1 3.4 3.4L10.4 8.6M9 10.8l-.8.8a2.4 2.4 0 0 1-3.4-3.4L5.6 7.4" /></Icon></button>
        </div>
      </div>
      <div
        ref={editor}
        className="editor-surface"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label="Bio"
        suppressContentEditableWarning
        onPaste={(event) => {
          event.preventDefault();
          const html = event.clipboardData.getData("text/html");
          const plain = event.clipboardData.getData("text/plain");
          const source = html || plain.split(/\n+/).map((line) => `<p>${line}</p>`).join("");
          document.execCommand("insertHTML", false, bioHtml(source) || "");
          publish();
        }}
        onInput={publish}
      />
    </div>
  );
}
