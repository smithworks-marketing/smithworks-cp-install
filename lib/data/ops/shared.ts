export class OperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OperationError";
  }
}

export function requireCompany(companyId: string) {
  if (!companyId || companyId.length !== 36) throw new OperationError("A company is required.");
}

export type GrantRow = { preset_key: string; kind: string; company_id: string | null };
