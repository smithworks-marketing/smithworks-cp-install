export type AccountRequestInput = {
  email: string;
  name: string;
  note: string;
};

export type AccountApprovalOutcome = "approve" | "review" | "deny";

export type AccountApprovalDecision = {
  outcome: AccountApprovalOutcome;
  condition: string;
};

export type AccountApprovalCondition = {
  id: string;
  decide: (input: AccountRequestInput) => Promise<AccountApprovalDecision | null> | AccountApprovalDecision | null;
};

export const ACCOUNT_APPROVAL_CONDITIONS: AccountApprovalCondition[] = [];

export async function decideAccountRequest(input: AccountRequestInput, conditions: AccountApprovalCondition[] = ACCOUNT_APPROVAL_CONDITIONS): Promise<AccountApprovalDecision> {
  for (const condition of conditions) {
    const decision = await condition.decide(input);
    if (!decision || decision.outcome === "review") continue;
    return { outcome: decision.outcome, condition: condition.id };
  }
  return { outcome: "review", condition: "" };
}
