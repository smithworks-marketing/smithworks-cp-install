import { restoreVersionFormAction } from "@/app/admin/actions";

export function PageVersions({
  pageId,
  versions,
}: {
  pageId: string;
  versions: Array<{ id: string; savedAt: string; kind: string; title: string }>;
}) {
  return (
    <section className="page-versions">
      <h2>Saved versions</h2>
      {versions.length ? (
        <ul>
          {versions.map((version) => (
            <li key={version.id}>
              <form action={restoreVersionFormAction}>
                <input name="id" type="hidden" value={pageId} />
                <input name="versionId" type="hidden" value={version.id} />
                <span>{version.savedAt} · {version.kind === "published" ? "Published" : "Saved"} · {version.title}</span>
                <button type="submit">Use this version</button>
              </form>
            </li>
          ))}
        </ul>
      ) : <p>No saved versions yet. Save or publish the page to keep one.</p>}
    </section>
  );
}
