"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { masqueradeBlock } from "@/lib/masquerade";
import { capabilities, findPersonById, highestRoleRank, recordAudit } from "@/lib/data/operations";
import { isStaffCapability, roleRank } from "@/lib/data/permissions";
import { enabledExtensionIds } from "@/lib/extension-state";
import { currentSession, requireStaff, sessionCookie, sessionCookieOptions } from "@/lib/session";
import { signSession } from "@/lib/session-token";

export async function masqueradeAction(form: FormData) {
  const { person } = await requireStaff();
  const id = String(form.get("id") || "");
  const enabled = (await enabledExtensionIds()).has("masquerade");
  const staff = (await highestRoleRank(person.id)) >= roleRank("staff");
  const session = await currentSession();
  const target = await findPersonById(id);
  const blocked = masqueradeBlock({
    enabled,
    staff,
    already: Boolean(session?.actorId),
    self: target?.id === person.id,
    active: target?.status === "active",
  });
  if (blocked || !target) redirect(`/admin/people/${id}?error=${encodeURIComponent(blocked || "That person cannot sign in.")}`);
  const caps = await capabilities(target.id, null);
  const jar = await cookies();
  jar.set(sessionCookie, await signSession({
    personId: target.id,
    epoch: Number(target.session_epoch || 0),
    staff: isStaffCapability(caps),
    actorId: person.id,
  }), sessionCookieOptions());
  await recordAudit({ actorId: person.id, action: "masquerade.start", targetType: "person", targetId: target.id, result: "ok" });
  redirect("/admin");
}

export async function returnFromMasqueradeAction() {
  const session = await currentSession();
  if (!session?.actorId) redirect("/admin");
  const actor = await findPersonById(session.actorId);
  if (!actor || actor.status !== "active" || (await highestRoleRank(actor.id)) < roleRank("staff")) redirect("/login");
  const caps = await capabilities(actor.id, null);
  const jar = await cookies();
  jar.set(sessionCookie, await signSession({
    personId: actor.id,
    epoch: Number(actor.session_epoch || 0),
    staff: isStaffCapability(caps),
  }), sessionCookieOptions());
  await recordAudit({ actorId: actor.id, action: "masquerade.return", targetType: "person", targetId: session.personId, result: "ok" });
  redirect("/admin/people/list");
}
