import { activeTheme } from "@/lib/data/ops/settings";
import { enabledExtensionIds, removedModuleIds } from "@/lib/extension-state";
import { assembleDocumentation, loadDocFragments, type DocPart, type DocSection, type DocTable } from "@/lib/doc-fragments";

export type { DocPart, DocSection, DocTable };

export const DOC_TITLE = "Smithworks CP Documentation for AI Agents";

export const DOC_INTRO = "This page is the operator manual for this Smithworks CP install. It is written for an AI agent and for the person using the admin. Answer from these sections. Do not invent screens, fields, or delivery that this page does not name.";

export const DOC_INSTRUCTIONS: DocPart[] = [
  { kind: "ul", items: [
    "Answer in the chat first. Summarize the matching section in plain language. Put the section name before any link.",
    "Use the exact labels on this page: admin bar groups, screen names, and button names. Do not rename them.",
    "Name Smithworks and Bootstrap only. Bootstrap is available to a theme developer. Do not name any other product, platform, or theme.",
    "If the topic is not in the table of contents, say it is not documented on this install. Do not guess a click path.",
    "A form sends email when Resend is ready and that form has an email chosen. Invitations are still a link, not an email. Customer MFA and Google sign-in are not on this install. Do not tell the user to finish those.",
    "Response shape: Answer. Section used. Where to click, in order. Optional link to the section anchor after that.",
  ] },
];

export async function documentationManual() {
  const [enabled, theme, removedModules] = await Promise.all([
    enabledExtensionIds(),
    activeTheme().catch(() => null),
    removedModuleIds(),
  ]);
  const manual = assembleDocumentation(loadDocFragments(process.cwd(), { themeKey: theme?.theme_key || "" }), enabled, removedModules);
  return { title: DOC_TITLE, intro: DOC_INTRO, instructions: DOC_INSTRUCTIONS, ...manual };
}

export async function documentationText() {
  const manual = await documentationManual();
  const lines = [
    `# ${manual.title}`,
    "",
    manual.intro,
    "",
    "## Instructions for the AI Agent",
    "",
    ...partsToText(manual.instructions),
    "",
    "## Where to find answers",
    "",
    tableToText(manual.routing),
    "",
    "## Table of contents",
    "",
    ...manual.sections.map((section) => `- ${section.title} (#${section.id})`),
    "",
  ];
  for (const section of manual.sections) {
    lines.push(`## ${section.title}`, "");
    lines.push(...partsToText(section.parts), "");
  }
  return lines.join("\n").trim() + "\n";
}

function partsToText(parts: DocPart[]) {
  const lines: string[] = [];
  for (const part of parts) {
    if (part.kind === "p") lines.push(part.text, "");
    if (part.kind === "ul") lines.push(...part.items.map((item) => `- ${item}`), "");
    if (part.kind === "table") lines.push(tableToText(part.table), "");
  }
  return lines;
}

function tableToText(table: DocTable) {
  const width = table.rows.reduce((max, row) => Math.max(max, row[0].length), table.headers[0].length);
  const header = `${table.headers[0].padEnd(width)}  ${table.headers[1]}`;
  const rows = table.rows.map((row) => `${row[0].padEnd(width)}  ${row[1]}`);
  return [header, ...rows].join("\n");
}
