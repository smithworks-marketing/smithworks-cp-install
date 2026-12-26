export const VIEW_SCOPES = ["all", "team", "own"] as const;
export const ACTION_SCOPES = ["all", "team", "own", "none"] as const;
export type ViewScope = (typeof VIEW_SCOPES)[number];
export type ActionScope = (typeof ACTION_SCOPES)[number];
export type ContactAction = "see" | "edit" | "delete" | "export" | "lists" | "send";

export type ScopedContact = {
  organizationId: string;
  ownerId: string;
  teamId: string;
};

export type ContactAccess = {
  view: ViewScope;
  create: boolean;
  edit: ActionScope;
  delete: ActionScope;
  export: boolean;
  lists: boolean;
  send: boolean;
};

export const DEFAULT_CONTACT_ACCESS: ContactAccess = {
  view: "all",
  create: true,
  edit: "all",
  delete: "all",
  export: true,
  lists: true,
  send: true,
};

function viewScope(value: unknown): ViewScope | "" {
  return VIEW_SCOPES.includes(value as ViewScope) ? value as ViewScope : "";
}

function actionScope(value: unknown): ActionScope | "" {
  return ACTION_SCOPES.includes(value as ActionScope) ? value as ActionScope : "";
}

export function readContactAccess(raw: string | null | undefined): ContactAccess {
  let parsed: Record<string, unknown> = {};
  if (raw) {
    try {
      const value = JSON.parse(raw);
      if (value && typeof value === "object") parsed = value as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }
  return {
    view: viewScope(parsed.view) || DEFAULT_CONTACT_ACCESS.view,
    create: typeof parsed.create === "boolean" ? parsed.create : DEFAULT_CONTACT_ACCESS.create,
    edit: actionScope(parsed.edit) || DEFAULT_CONTACT_ACCESS.edit,
    delete: actionScope(parsed.delete) || DEFAULT_CONTACT_ACCESS.delete,
    export: typeof parsed.export === "boolean" ? parsed.export : DEFAULT_CONTACT_ACCESS.export,
    lists: typeof parsed.lists === "boolean" ? parsed.lists : DEFAULT_CONTACT_ACCESS.lists,
    send: typeof parsed.send === "boolean" ? parsed.send : DEFAULT_CONTACT_ACCESS.send,
  };
}

export function scopeCovers(scope: ViewScope | ActionScope, contact: ScopedContact, personId: string, organizationIds: string[], teammateIds: string[]) {
  if (scope === "none") return false;
  if (!contact.organizationId || !organizationIds.includes(contact.organizationId)) return false;
  if (scope === "all") return true;
  if (!personId || !contact.ownerId) return false;
  if (scope === "own") return contact.ownerId === personId;
  return contact.ownerId === personId || teammateIds.includes(contact.ownerId);
}

export function accessAllows(access: ContactAccess, contact: ScopedContact, personId: string, organizationIds: string[], teammateIds: string[], action: ContactAction) {
  if (!scopeCovers(access.view, contact, personId, organizationIds, teammateIds)) return false;
  if (action === "see") return true;
  if (action === "edit") return scopeCovers(access.edit, contact, personId, organizationIds, teammateIds);
  if (action === "delete") return scopeCovers(access.delete, contact, personId, organizationIds, teammateIds);
  if (action === "export") return access.export;
  if (action === "lists") return access.lists;
  return access.send;
}

export const LIST_SHARES = ["private", "organization", "site", "organizations", "teams"] as const;
export type ListShareName = (typeof LIST_SHARES)[number];

export function listShare(value: string): ListShareName | "" {
  return LIST_SHARES.includes(value as ListShareName) ? value as ListShareName : "";
}

export function listOpen(input: {
  personId: string;
  siteAdmin: boolean;
  organizationIds: string[];
  teamIds: string[];
  createdBy: string;
  share: ListShareName;
  organizationId: string;
  audiences: string[];
  listTeamIds: string[];
}) {
  if (input.createdBy && input.createdBy === input.personId) return true;
  if (input.share === "private") return input.siteAdmin && input.createdBy === "";
  if (input.siteAdmin) return true;
  if (input.share === "site") return true;
  if (input.share === "organization") return input.organizationIds.includes(input.organizationId);
  if (input.share === "organizations") return input.audiences.some((organizationId) => input.organizationIds.includes(organizationId));
  if (input.share === "teams") return input.listTeamIds.some((teamId) => input.teamIds.includes(teamId));
  return false;
}
