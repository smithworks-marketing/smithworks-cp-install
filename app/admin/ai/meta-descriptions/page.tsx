import { assertExtensionEnabled } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function MetaDescriptionsPage() {
  await requireStaff();
  await assertExtensionEnabled("ai-meta-descriptions");
  redirect("/admin/extensions/ai-meta-descriptions");
}
