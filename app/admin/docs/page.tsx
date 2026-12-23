import { redirect } from "next/navigation";
import { replaceDocLinkAction } from "./actions";
import { DocShare } from "@/components/DocShare";
import { DocumentationManual } from "@/components/DocumentationManual";
import { ensureDocLink } from "@/lib/data/operations";
import { canReadDocs } from "@/lib/docs-access";
import { requireStaff } from "@/lib/session";

export default async function DocsPage() {
  const { person } = await requireStaff();
  if (!(await canReadDocs())) redirect("/admin");
  const token = await ensureDocLink(person.id);
  const base = (process.env.APP_BASE_URL || "https://cp.smithworks.marketing").replace(/\/$/, "");
  const link = `${base}/guide/${token}`;
  return (
    <main>
      <DocumentationManual sourceHref="/admin/docs/source" indexHref="/admin/docs/index" afterTitle={<DocShare link={link} action={replaceDocLinkAction} />} />
    </main>
  );
}
