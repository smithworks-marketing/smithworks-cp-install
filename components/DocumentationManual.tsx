import type { ReactNode } from "react";
import { loadManifest } from "@/lib/data/manifest";
import { documentationManual, type DocPart, type DocSection, type DocTable } from "@/lib/guides";

export async function DocumentationManual({ sourceHref, indexHref, sectionId, afterTitle }: { sourceHref: string; indexHref?: string; sectionId?: string; afterTitle?: ReactNode }) {
  const manifest = loadManifest();
  const manual = await documentationManual();
  const section = sectionId ? manual.sections.find((item) => item.id === sectionId) : null;
  return (
    <div className="ai-docs">
      <h1>{section ? section.title : manual.title}</h1>
      {section ? <p><a href="/admin/docs">Documentation</a></p> : afterTitle}
      {section ? null : <p>Core {manifest.core}. Theme {manifest.theme.id} {manifest.theme.version}.</p>}
      {section ? null : <p>{manual.intro}</p>}
      <p className="doc-note">Start with the text copy at <a href={sourceHref}>{sourceHref}</a>. Then read <a href="/admin/docs#ai-doc-instructions">Instructions for the AI Agent</a>, then <a href="/admin/docs#where-to-find-answers">Where to find answers</a>.{indexHref ? <> The topic index is <a href={indexHref}>{indexHref}</a>.</> : null}</p>
      {section ? (
        <article id={section.id}>
          <DocParts parts={section.parts} sections={manual.sections} />
        </article>
      ) : (
        <>
          <h2 id="ai-doc-instructions">Instructions for the AI Agent</h2>
          <DocParts parts={manual.instructions} sections={manual.sections} />
          <h2 id="where-to-find-answers">Where to find answers</h2>
          <DocTableView table={manual.routing} sections={manual.sections} />
          <h2 id="toc">Table of contents</h2>
          <ul className="doc-toc">
            <li><a href="#ai-doc-instructions">Instructions for the AI Agent</a></li>
            <li><a href="#where-to-find-answers">Where to find answers</a></li>
            {manual.sections.map((item) => <li key={item.id}><a href={`/admin/docs/section/${item.id}`}>{item.title}</a></li>)}
          </ul>
        </>
      )}
    </div>
  );
}

function DocParts({ parts, sections }: { parts: DocPart[]; sections: DocSection[] }) {
  return (
    <>
      {parts.map((part, index) => {
        if (part.kind === "p") return <p key={index}>{part.text}</p>;
        if (part.kind === "ul") return <ul key={index}>{part.items.map((item) => <li key={item}>{item}</li>)}</ul>;
        return <DocTableView key={index} table={part.table} sections={sections} />;
      })}
    </>
  );
}

function DocTableView({ table, sections }: { table: DocTable; sections: DocSection[] }) {
  return (
    <table>
      <thead><tr>{table.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
      <tbody>
        {table.rows.map((row) => <tr key={row[0]}><td>{row[0]}</td><td><a href={sectionHref(row[1], sections)}>{row[1]}</a></td></tr>)}
      </tbody>
    </table>
  );
}

function sectionHref(title: string, sections: DocSection[]) {
  const id = sections.find((section) => section.title === title)?.id;
  return id ? `/admin/docs/section/${id}` : "/admin/docs";
}
