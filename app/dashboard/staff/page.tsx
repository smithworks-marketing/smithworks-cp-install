import { redirect } from "next/navigation";
import { personCanOpenStaffHome } from "@/components/DashboardHome";
import { signedInLandingPath } from "@/lib/role-home";
import { requirePerson } from "@/lib/session";

export default async function StaffDashboardPage({ searchParams }: { searchParams: Promise<{ arrange?: string }> }) {
  const person = await requirePerson();
  if (!await personCanOpenStaffHome(person.id)) redirect("/dashboard");
  const params = await searchParams;
  const path = await signedInLandingPath(person.id);
  redirect(params.arrange === "1" && path !== "/" ? `${path}?arrange=1` : path);
}
