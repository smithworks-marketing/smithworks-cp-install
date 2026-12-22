export function masqueradeBlock(input: { enabled: boolean; staff: boolean; already: boolean; self: boolean; active: boolean }) {
  if (!input.enabled) return "Masquerade is off.";
  if (!input.staff) return "Staff sign in as another person.";
  if (input.already) return "Switch back before signing in as someone else.";
  if (input.self) return "You are already this person.";
  if (!input.active) return "That person cannot sign in.";
  return "";
}
