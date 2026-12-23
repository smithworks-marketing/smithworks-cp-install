import { notFound, redirect } from "next/navigation";
import { DocumentationManual } from "@/components/DocumentationManual";
import { canReadDocs } from "@/lib/docs-access";
import { documentationManual } from "@/lib/guides";
import { requireStaff } from "@/lib/session";

export default async function DocSectionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  if (!(await canReadDocs())) redirect("/admin");
  const { id } = await params;
  const manual = await documentationManual();
  if (!manual.sections.some((section) => section.id === id)) notFound();
  return (
    <main>
      <DocumentationManual sourceHref="/admin/docs/source" indexHref="/admin/docs/index" sectionId={id} />
    </main>
  );
}
