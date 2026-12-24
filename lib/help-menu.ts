export function showHelpMenu(input: { documentation: boolean; tips: boolean; help: boolean }) {
  return input.documentation && input.tips && input.help;
}
