export function templateAvailability(titles: string[]) {
  const names = [...new Set(titles.map((title) => title.trim()).filter(Boolean))].sort((left, right) => left.localeCompare(right, "en"));
  if (!names.length) return "This template is not offered on New page.";
  return `Available to: ${names.join(", ")}.`;
}
