import { listContentKinds } from "@/lib/data/content-kinds";
import { query } from "@/lib/data/db";
import { createId } from "@/lib/data/ids";
import { directPersonRole, getGroup, highestRoleRank } from "@/lib/data/ops/access";
import { recordAudit } from "@/lib/data/ops/audit";
import { OperationError } from "@/lib/data/ops/shared";
import { roleRank } from "@/lib/data/permissions";

export type AuthorScope = { open: boolean; limited: boolean; kinds: string[] };

export function pageMatchesAuthor(scope: AuthorScope, personId: string, authorId: string, kind: string) {
  if (scope.open) return true;
  if (authorId.trim() !== personId) return false;
  if (!scope.limited) return true;
  return scope.kinds.includes(kind);
}

export async function authorScope(personId: string): Promise<AuthorScope> {
  if ((await highestRoleRank(personId)) > roleRank("author")) return { open: true, limited: false, kinds: [] };
  if ((await directPersonRole(personId)) !== "author") return { open: false, limited: false, kinds: [] };
  return { open: false, limited: true, kinds: await authorKindKeys(personId) };
}

export async function listAuthorUsers() {
  return query<Array<{ id: string; name: string; email: string }>>(
    `SELECT p.id, p.name, p.email
     FROM people p
     JOIN group_members gm ON gm.person_id = p.id
     JOIN access_groups ag ON ag.id = gm.group_id AND ag.group_key = 'author'
     WHERE p.status = 'active'
     ORDER BY p.name, p.email`,
  );
}

async function authorKindKeys(personId: string) {
  const rows = await query<Array<{ kind_key: string }>>(
    `SELECT kind_key FROM author_scopes WHERE person_id = ?
     UNION
     SELECT s.kind_key FROM author_scopes s
     JOIN group_members gm ON gm.group_id = s.group_id
     WHERE gm.person_id = ?
     UNION
     SELECT s.kind_key FROM author_scopes s
     JOIN group_organizations go ON go.group_id = s.group_id
     JOIN memberships m ON m.company_id = go.company_id
     WHERE m.person_id = ? AND m.status = 'active'`,
    [personId, personId, personId],
  );
  return [...new Set(rows.map((row) => row.kind_key))];
}

export async function listAuthorAssignments() {
  const rows = await query<Array<{ person_id: string | null; group_id: string | null; kind_key: string; person_name: string | null; person_email: string | null; group_name: string | null }>>(
    `SELECT s.person_id, s.group_id, s.kind_key, p.name AS person_name, p.email AS person_email, ag.name AS group_name
     FROM author_scopes s
     LEFT JOIN people p ON p.id = s.person_id
     LEFT JOIN access_groups ag ON ag.id = s.group_id
     ORDER BY COALESCE(p.name, p.email, ag.name), s.kind_key`,
  );
  const grouped = new Map<string, { target: string; label: string; kind: "user" | "team"; types: string[] }>();
  for (const row of rows) {
    const target = row.person_id ? `person:${row.person_id}` : `group:${row.group_id}`;
    const current = grouped.get(target) || {
      target,
      label: row.person_id ? (row.person_name || row.person_email || "User") : (row.group_name || "Team"),
      kind: row.person_id ? "user" as const : "team" as const,
      types: [],
    };
    current.types.push(row.kind_key);
    grouped.set(target, current);
  }
  return [...grouped.values()];
}

export async function saveAuthorAssignment(input: { target: string; kinds: string[]; actorId: string; remove?: boolean }) {
  const match = /^(person|group):([0-9a-f-]{36})$/i.exec(input.target);
  if (!match) throw new OperationError("Choose a user or a team.");
  const [, who, id] = match;
  const known = new Set((await listContentKinds()).map((kind) => kind.kind_key));
  const kinds = [...new Set(input.kinds.filter((kind) => known.has(kind)))];
  if (!input.remove && !kinds.length) throw new OperationError("Choose at least one content type.");
  if (who === "person") await savePersonAuthor(id, kinds);
  else await saveTeamAuthor(id, kinds);
  await recordAudit({ actorId: input.actorId, action: "author.scope", targetType: who === "person" ? "person" : "group", targetId: id, result: "ok", detail: { kinds } });
}

async function savePersonAuthor(personId: string, kinds: string[]) {
  if ((await directPersonRole(personId)) !== "author") throw new OperationError("Set this account to Author first.");
  await query("DELETE FROM author_scopes WHERE person_id = ?", [personId]);
  for (const kind of kinds) await query("INSERT INTO author_scopes (id, person_id, group_id, kind_key) VALUES (?, ?, NULL, ?)", [createId(), personId, kind]);
}

async function saveTeamAuthor(groupId: string, kinds: string[]) {
  const group = await getGroup(groupId);
  if (!group || group.system_group) throw new OperationError("Choose a team.");
  await query("DELETE FROM author_scopes WHERE group_id = ?", [groupId]);
  for (const kind of kinds) await query("INSERT INTO author_scopes (id, person_id, group_id, kind_key) VALUES (?, NULL, ?, ?)", [createId(), groupId, kind]);
}
