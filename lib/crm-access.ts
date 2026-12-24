import { redirect } from "next/navigation";
import { highestRoleRank } from "@/lib/data/operations";
import { extensionAllows, extensionSetRole } from "@/lib/extension-access";
import { assertExtensionEnabled, loadExtensionAccess } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

export async function requireCrm(set: "use" | "edit") {
  const staff = await requireStaff();
  await assertExtensionEnabled("crm");
  const rank = await highestRoleRank(staff.person.id);
  const access = await loadExtensionAccess();
  if (!extensionAllows(rank, extensionSetRole(access, "crm", set))) redirect("/admin");
  return { ...staff, manage: extensionAllows(rank, extensionSetRole(access, "crm", "edit")) };
}
