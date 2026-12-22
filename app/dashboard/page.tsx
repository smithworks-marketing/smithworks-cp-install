import { redirect } from "next/navigation";
import { DashboardHome } from "@/components/DashboardHome";
import { signedInHomePath } from "@/lib/role-home";
import { requirePerson } from "@/lib/session";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ arrange?: string }> }) {
  const person = await requirePerson();
  const params = await searchParams;
  const path = await signedInHomePath(person.id);
  if (path) redirect(params.arrange === "1" ? `${path}?arrange=1` : path);
  return <DashboardHome home="customer" arrange={params.arrange === "1"} />;
}
