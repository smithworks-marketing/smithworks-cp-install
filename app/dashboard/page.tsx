import { redirect } from "next/navigation";
import { signedInLandingPath } from "@/lib/role-home";
import { requirePerson } from "@/lib/session";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ arrange?: string }> }) {
  const person = await requirePerson();
  const params = await searchParams;
  const path = await signedInLandingPath(person.id);
  redirect(params.arrange === "1" && path !== "/" ? `${path}?arrange=1` : path);
}
