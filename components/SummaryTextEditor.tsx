"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { characterCount } from "@/lib/ai-meta-instructions";
import { SUMMARY_TEXT_LIMIT, summaryTextHtml, summaryTextLength } from "@/lib/page-summary";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

function placeCaret(node: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export function SummaryTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const editor = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);
  const [active, setActive] = useState({ bold: false, italic: false, underline: false });
  const left = SUMMARY_TEXT_LIMIT - summaryTextLength(value);
  const state = left <= 0 ? "over" : left <= 35 ? "low" : "ok";
  useEffect(() => {
    const node = editor.current;
    if (!node || value === shown.current) return;
    shown.current = value;
    node.innerHTML = summaryTextHtml(value) || "<p><br></p>";
    if (document.activeElement === node) placeCaret(node);
  }, [value]);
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
  function publish(html: string) {
    const next = summaryTextHtml(html);
    shown.current = next;
    onChange(next);
  }
  function run(command: "bold" | "italic" | "underline") {
    editor.current?.focus();
    document.execCommand(command);
    publish(editor.current?.innerHTML || "");
  }
  return (
    <div className="editor summary-editor">
      <div className="editor-bar" role="toolbar" aria-label="Summary formatting" onMouseDown={(event) => event.preventDefault()}>
        <div className="editor-group">
          <button type="button" className="editor-tool" aria-label="Bold" title="Bold" aria-pressed={active.bold || undefined} onClick={() => run("bold")}><Icon><path d="M4.5 2.5h4.2a2.4 2.4 0 0 1 0 4.8H4.5zM4.5 7.3h5a2.6 2.6 0 0 1 0 5.2h-5z" /></Icon></button>
          <button type="button" className="editor-tool" aria-label="Italic" title="Italic" aria-pressed={active.italic || undefined} onClick={() => run("italic")}><Icon><path d="M10 2.5H6.5M9.5 13.5H6M9.2 2.5L6.8 13.5" /></Icon></button>
          <button type="button" className="editor-tool" aria-label="Underline" title="Underline" aria-pressed={active.underline || undefined} onClick={() => run("underline")}><Icon><path d="M4.5 2.5v5a3.5 3.5 0 0 0 7 0v-5M3.5 13.5h9" /></Icon></button>
        </div>
      </div>
      <div
        ref={editor}
        className="editor-surface"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label="Summary text"
        suppressContentEditableWarning
        onBeforeInput={(event) => {
          const native = event.nativeEvent;
          if (native.inputType === "insertLineBreak") {
            event.preventDefault();
            document.execCommand("insertParagraph");
            return;
          }
          if (native.inputType !== "insertText" && native.inputType !== "insertReplacementText") return;
          const node = editor.current;
          if (!node) return;
          const selected = window.getSelection()?.toString().replace(/\n/g, "").length || 0;
          const adding = native.data?.length || 0;
          if (summaryTextLength(node.innerHTML) - selected + adding > SUMMARY_TEXT_LIMIT) event.preventDefault();
        }}
        onPaste={(event) => {
          event.preventDefault();
          const node = editor.current;
          if (!node) return;
          const selected = window.getSelection()?.toString().replace(/\n/g, "").length || 0;
          const room = SUMMARY_TEXT_LIMIT - (summaryTextLength(node.innerHTML) - selected);
          if (room <= 0) return;
          const html = event.clipboardData.getData("text/html");
          const plain = event.clipboardData.getData("text/plain");
          const source = html || plain.split(/\n+/).map((line) => `<p>${line}</p>`).join("");
          const clean = summaryTextHtml(source, room);
          if (!clean) return;
          document.execCommand("insertHTML", false, clean);
          publish(node.innerHTML);
        }}
        onDrop={(event) => event.preventDefault()}
        onInput={() => {
          const node = editor.current;
          if (!node) return;
          if (summaryTextLength(node.innerHTML) > SUMMARY_TEXT_LIMIT || /<(?!\/?(?:p|strong|em|u|b|i|br)\b)[^>]+>/i.test(node.innerHTML)) {
            node.innerHTML = summaryTextHtml(node.innerHTML) || "<p><br></p>";
            placeCaret(node);
          }
          publish(node.innerHTML);
        }}
      />
      <p className="meta-count" data-state={state}>{characterCount(Math.max(left, 0))}</p>
    </div>
  );
}
