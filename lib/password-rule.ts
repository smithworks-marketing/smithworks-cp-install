const COMMON = new Set([
  "password",
  "password1234",
  "password12345",
  "123456789012",
  "qwertyuiopas",
  "letmein12345",
  "welcome12345",
  "changeme1234",
  "adminadmin12",
  "smithworks12",
]);

export const PASSWORD_MIN = 12;
export const PASSWORD_RULE = "Use at least 12 characters, and do not use a common password.";

export function passwordProblem(value: string) {
  const password = value.trim();
  if (password.length < PASSWORD_MIN) return PASSWORD_RULE;
  if (COMMON.has(password.toLowerCase())) return PASSWORD_RULE;
  return "";
}
