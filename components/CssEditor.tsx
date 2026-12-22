"use client";

import { useEffect, useRef, useState } from "react";

export function CssEditor({
  initial,
  resetKey,
  onChange,
  onSave,
}: {
  initial: string;
  resetKey: string;
  onChange: (value: string) => void;
  onSave: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  const initialRef = useRef(initial);
  const [place, setPlace] = useState({ line: 1, column: 1 });
  onChangeRef.current = onChange;
  onSaveRef.current = onSave;
  initialRef.current = initial;
  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const doc = initialRef.current;
    let view: { destroy: () => void } | null = null;
    let cancelled = false;
    (async () => {
      const [{ EditorView, basicSetup }, { EditorState, Prec }, { css }, { indentUnit }, { keymap }] = await Promise.all([
        import("codemirror"),
        import("@codemirror/state"),
        import("@codemirror/lang-css"),
        import("@codemirror/language"),
        import("@codemirror/view"),
      ]);
      if (cancelled || !parent.isConnected) return;
      const editor = new EditorView({
        parent,
        doc,
        extensions: [
          basicSetup,
          css(),
          indentUnit.of("  "),
          EditorState.tabSize.of(2),
          EditorView.lineWrapping,
          Prec.highest(keymap.of([{
            key: "Mod-s",
            run: () => {
              onSaveRef.current();
              return true;
            },
          }])),
          EditorView.theme({
            "&": { height: "100%", background: "#fff" },
            ".cm-scroller": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: "13px", lineHeight: "1.55" },
            ".cm-gutters": { background: "#f8f9fa", color: "#8b9391", borderRight: "1px solid #e5e7ea" },
            ".cm-activeLineGutter": { background: "#e8f3fa", color: "#005287" },
            ".cm-activeLine": { background: "#f3f8fc" },
            "&.cm-focused": { outline: "none" },
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
            if (update.docChanged || update.selectionSet) {
              const cursor = update.state.selection.main.head;
              const line = update.state.doc.lineAt(cursor);
              setPlace({ line: line.number, column: cursor - line.from + 1 });
            }
          }),
        ],
      });
      view = editor;
      editor.focus();
    })();
    return () => {
      cancelled = true;
      view?.destroy();
    };
  }, [resetKey]);
  return (
    <div className="css-editor">
      <div className="css-editor-tab" aria-hidden="true"><span>custom-styles.css</span></div>
      <div ref={host} className="css-editor-body" />
      <div className="css-editor-status" aria-live="polite">
        <span>Ln {place.line}, Col {place.column}</span>
        <span>Spaces: 2</span>
        <span>CSS</span>
      </div>
    </div>
  );
}
