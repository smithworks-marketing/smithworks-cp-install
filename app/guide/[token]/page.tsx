import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocumentationManual } from "@/components/DocumentationManual";
import { personIdForDocLink } from "@/lib/data/operations";
import { personCanReadDocs } from "@/lib/docs-access";
import { DOC_TITLE } from "@/lib/guides";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const personId = await personIdForDocLink(token).catch(() => "");
  const open = Boolean(personId) && await personCanReadDocs(personId).catch(() => false);
  return { title: open ? DOC_TITLE : "Page not found", robots: { index: false, follow: false } };
}

export default async function GuidePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const personId = await personIdForDocLink(token);
  if (!personId || !(await personCanReadDocs(personId))) notFound();
  return (
    <main className="doc-frame" id="content">
      <DocumentationManual sourceHref={`/guide/${token}/source`} />
    </main>
  );
}
