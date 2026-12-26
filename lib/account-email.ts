const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function accountEmailChange(current: string, next: string, confirm: string) {
  const wanted = next.trim().toLowerCase();
  const again = confirm.trim().toLowerCase();
  if (!wanted && !again) return {};
  if (!wanted || !again) return { error: "Enter the new email in both fields." };
  if (!EMAIL.test(wanted)) return { error: "Enter a valid email address." };
  if (wanted !== again) return { error: "Those email addresses do not match." };
  if (wanted === current.trim().toLowerCase()) return {};
  return { email: wanted };
}
