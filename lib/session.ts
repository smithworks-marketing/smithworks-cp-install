import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { capabilities, findPersonById, highestRoleRank, membershipCompanyIds } from "./data/operations";
import { isStaffCapability, roleRank } from "./data/permissions";
import { customerAbsoluteMs, readSession, signSession } from "./session-token";

export { readSession, signSession };
export const sessionCookie = "swcp_session";

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (process.env.APP_BASE_URL || "").startsWith("https://"),
    path: "/",
    maxAge: Math.floor(customerAbsoluteMs / 1000),
  };
}

export async function issueSession(personId: string) {
  const person = await findPersonById(personId);
  if (!person) throw new Error("That person was not found.");
  const caps = await capabilities(personId, null);
  return signSession({ personId, epoch: Number(person.session_epoch || 0), staff: isStaffCapability(caps) });
}

export function safeReturn(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/dashboard";
  return value;
}

export async function currentSession() {
  const jar = await cookies();
  return readSession(jar.get(sessionCookie)?.value);
}

export async function currentPerson() {
  const session = await currentSession();
  if (!session) return null;
  const person = await findPersonById(session.personId);
  if (!person || person.status !== "active" || Number(person.session_epoch || 0) !== session.epoch) return null;
  if (session.actorId) {
    const actor = await findPersonById(session.actorId);
    if (!actor || actor.status !== "active" || (await highestRoleRank(actor.id)) < roleRank("staff")) return null;
  }
  return person;
}

export async function personCapabilities(personId: string) {
  const companyIds = await membershipCompanyIds(personId);
  const caps = new Set(await capabilities(personId, null));
  for (const id of companyIds) {
    for (const cap of await capabilities(personId, id)) caps.add(cap);
  }
  return { caps, companyIds };
}

export async function selectedCompanyId(personId: string) {
  const ids = await membershipCompanyIds(personId);
  return ids[0] || null;
}

export async function requirePerson() {
  const person = await currentPerson();
  if (!person) redirect("/login?returnTo=/dashboard");
  return person;
}

export async function requireStaff() {
  const person = await currentPerson();
  if (!person) redirect("/login?returnTo=/admin");
  const { caps, companyIds } = await personCapabilities(person.id);
  if (!isStaffCapability(caps) && !caps.has("people.manage") && !caps.has("presets.assign")) redirect("/");
  return { person, caps, companyId: companyIds[0] || null, companyIds };
}

export async function requirePeopleManager() {
  const staff = await requireStaff();
  if (!staff.caps.has("people.manage") && !staff.caps.has("operators.manage")) redirect("/admin");
  return staff;
}
