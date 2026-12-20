import { notFound, redirect } from "next/navigation";
import { assertExtensionEnabled, assertExtensionSet } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

export default async function AiPage({ searchParams }: { searchParams: Promise<{ saved?: string; removed?: string; error?: string }> }) {
  const { person } = await requireStaff();
  await assertExtensionEnabled("ai");
  try {
    await assertExtensionSet(person.id, "ai", "configure");
  } catch {
    notFound();
  }
  const query = await searchParams;
  const params = new URLSearchParams();
  if (query.saved) params.set("saved", query.saved);
  if (query.removed) params.set("removed", query.removed);
  if (query.error) params.set("error", query.error);
  const suffix = params.toString();
  redirect(suffix ? `/admin/extensions/ai?${suffix}` : "/admin/extensions/ai");
}
