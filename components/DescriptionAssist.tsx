"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recommendPageDescriptionsAction, saveRecommendedMetaAction, saveRecommendedSummaryAction } from "@/app/admin/ai/meta-descriptions/actions";
import { EditorDialog } from "@/components/EditorDialog";
import { META_DESCRIPTION_LIMIT, characterCount, metaAcceptable, summaryFromRecommendation } from "@/lib/ai-meta-instructions";
import { SUMMARY_TEXT_LIMIT } from "@/lib/page-summary";

export function DescriptionAssist({
  pageId,
  field,
  commit = "fields",
  label = "AI",
}: {
  pageId: string;
  field: "summary" | "meta";
  commit?: "fields" | "meta" | "summary";
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const [meta, setMeta] = useState("");
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  const summaryOk = summary.trim().length > 0 && summary.trim().length <= SUMMARY_TEXT_LIMIT;
  const metaOk = metaAcceptable(meta);
  const primaryOk = field === "summary" ? summaryOk : metaOk;

  function openDialog() {
    setOpen(true);
    setBusy(false);
    setLoaded(false);
    setMessage("");
    setSummary("");
    setMeta("");
  }

  async function ask() {
    setBusy(true);
    setMessage("");
    const result = await recommendPageDescriptionsAction(pageId, field);
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setSummary(field === "summary" ? result.summary : "");
    setMeta(field === "meta" ? result.meta : "");
    setLoaded(true);
  }

  function acceptFields() {
    if (field === "summary") {
      const summaryHtml = summaryFromRecommendation(summary);
      if (summaryHtml) window.dispatchEvent(new CustomEvent("sw-summary-text", { detail: summaryHtml }));
    } else if (metaOk) {
      window.dispatchEvent(new CustomEvent("sw-meta-description", { detail: meta.replace(/\s+/g, " ").trim() }));
    }
    setOpen(false);
  }

  async function accept() {
    if (commit === "meta" || commit === "summary") {
      setBusy(true);
      const result = commit === "meta" ? await saveRecommendedMetaAction(pageId, meta) : await saveRecommendedSummaryAction(pageId, summary);
      setBusy(false);
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setOpen(false);
      if (commit === "meta") router.refresh();
      return;
    }
    acceptFields();
  }

  return (
    <>
      <button
        type="button"
        className="ai-write"
        onClick={openDialog}
      >
        {label}
      </button>
      {open ? (
        <EditorDialog title={field === "summary" ? "Summary text" : "Meta description"} onClose={() => { if (!busy) setOpen(false); }}>
          {busy ? <p className="ai-wait"><span className="ai-spin" aria-hidden="true" /> Reading the saved page.</p> : null}
          {!busy && !loaded && !message ? <p>Generate a recommendation from the saved page.</p> : null}
          {message ? <p className="error">{message}</p> : null}
          {loaded && field === "summary" ? (
            <>
              <label htmlFor={`ai-summary-${pageId}`}>Summary text</label>
              <textarea id={`ai-summary-${pageId}`} value={summary} rows={4} onChange={(event) => setSummary(event.target.value)} />
              <p className="meta-count" data-state={summaryOk ? "ok" : "over"}>{characterCount(SUMMARY_TEXT_LIMIT - summary.length)}</p>
            </>
          ) : null}
          {loaded && field === "meta" ? (
            <>
              <label htmlFor={`ai-meta-${pageId}`}>Meta description</label>
              <textarea id={`ai-meta-${pageId}`} value={meta} rows={3} onChange={(event) => setMeta(event.target.value)} />
              <p className="meta-count" data-state={metaOk ? "ok" : "over"}>{characterCount(META_DESCRIPTION_LIMIT - meta.length)}</p>
            </>
          ) : null}
          <p className="actions">
            {loaded ? <button type="button" disabled={!primaryOk || busy} onClick={() => void accept()}>Accept</button> : null}
            <button type="button" disabled={busy} onClick={() => void ask()}>{loaded ? "Regenerate" : "Generate"}</button>
            <button type="button" disabled={busy} onClick={() => setOpen(false)}>Close</button>
          </p>
        </EditorDialog>
      ) : null}
    </>
  );
}
