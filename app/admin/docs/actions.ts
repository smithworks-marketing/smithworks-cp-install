"use server";

import { redirect } from "next/navigation";
import { replaceDocLink } from "@/lib/data/operations";
import { canReadDocs } from "@/lib/docs-access";
import { requireStaff } from "@/lib/session";

export async function replaceDocLinkAction() {
  const { person } = await requireStaff();
  if (!(await canReadDocs())) redirect("/admin");
  await replaceDocLink(person.id);
  redirect("/admin/docs");
}
