"use client";

import { useEffect, useRef, useState } from "react";
import { cleanInstructionHtml, instructionText, safeInstructionHref } from "@/lib/ai-meta-instructions";

export function InstructionText({ id, label, value, max, onChange }: { id: string; label: string; value: string; max: number; onChange: (value: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(() => instructionText(value).length);
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = value;
  }, []);
  function commit(writeBack: boolean) {
    const html = cleanInstructionHtml(ref.current?.innerHTML || "", max);
    onChange(html);
    setCount(instructionText(html).length);
    if (writeBack && ref.current && ref.current.innerHTML !== html) ref.current.innerHTML = html;
  }
  function apply(command: string, argument?: string) {
    ref.current?.focus();
    document.execCommand(command, false, argument);
    commit(true);
  }
  function link() {
    const entered = window.prompt("Link address");
    if (!entered) return;
    const href = safeInstructionHref(entered);
    if (!href) return;
    apply("createLink", href);
  }
  return (
    <div className="instruction-field">
      <label htmlFor={id}>{label}</label>
      <div className="editor instruction-editor">
        <div className="editor-bar">
          <button type="button" className="editor-tool instruction-tool" onClick={() => apply("bold")}>Bold</button>
          <button type="button" className="editor-tool instruction-tool" onClick={() => apply("italic")}>Italic</button>
          <button type="button" className="editor-tool instruction-tool" onClick={() => apply("underline")}>Underline</button>
          <button type="button" className="editor-tool instruction-tool" onClick={() => apply("insertUnorderedList")}>Bullets</button>
          <button type="button" className="editor-tool instruction-tool" onClick={() => apply("insertOrderedList")}>Numbers</button>
          <button type="button" className="editor-tool instruction-tool" onClick={link}>Link</button>
        </div>
        <div id={id} ref={ref} className="instruction-text" contentEditable role="textbox" aria-multiline="true" onInput={() => commit(false)} onBlur={() => commit(true)} />
      </div>
      <p className="editor-note">{count} of {max} characters.</p>
    </div>
  );
}
