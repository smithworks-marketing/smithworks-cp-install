import { notFound, redirect } from "next/navigation";
import { pageByNumber } from "@/lib/data/operations";
import { canViewPage } from "@/lib/menu";
import { currentPerson } from "@/lib/session";

export default async function PageNumber({ params }: { params: Promise<{ nid: string }> }) {
  const { nid } = await params;
  const page = await pageByNumber(Number(nid));
  const person = await currentPerson();
  if (!page || page.company_id || page.content_type !== "public" || page.status !== "published") notFound();
  if (!(await canViewPage(String(page.id), person?.id || null))) notFound();
  redirect(page.is_homepage ? "/" : `/${page.slug}`);
}
