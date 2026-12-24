export const coreForgeIntervalMs = 15000;

export const coreForgeLines: readonly (readonly string[])[] = [
  [
    "Lighting the forge. The published core is on its way.",
    "Tying on the apron. This site is asking for the update.",
    "Stoking the fire. The build is getting started.",
    "Laying the published core on the anvil.",
    "Warming the iron. The first strikes are coming.",
  ],
  [
    "Pulling the published tag down from the shelf.",
    "Packing the release and sending it to the host.",
    "The host has the bundle. The unpacking starts.",
    "Carrying the new core across the shop.",
    "The tag is in hand. Setting it on the anvil.",
  ],
  [
    "The host is setting up the tools.",
    "Installing the pieces this core needs.",
    "Sorting the useful bits from the scrap.",
    "Laying out the files before the first strike.",
    "The bench is ready. The hammer comes next.",
  ],
  [
    "Hammering the release into shape.",
    "The build is striking. This one looks good.",
    "Sparks off the anvil. The new core is forming.",
    "It's taking shape nicely.",
    "Good metal. The pieces are fitting.",
  ],
  [
    "Still swinging. A core build takes real work.",
    "Not much longer. The host is still at it.",
    "Sweat on the brow, hammer in hand. Still going.",
    "Still at the anvil. We don't hand over a half-built core.",
    "Giving this build every bit of effort we have.",
  ],
  [
    "We know you're tired of waiting. The hammer is heavy too.",
    "Yes, still. If it helps, the blacksmith could use a nap too.",
    "You're tired of watching. We're tired of hammering. Call it even.",
    "Thanks for hanging in there. This site stays up while the work finishes.",
    "We feel it too. We'd both like a sandwich about now.",
  ],
];

export function coreForgeLine(step: number, random: () => number, previous = "") {
  const group = coreForgeLines[Math.min(Math.max(step, 0), coreForgeLines.length - 1)];
  const choices = group.filter((line) => line !== previous);
  return choices[Math.floor(random() * choices.length) % choices.length];
}

export function coreWatchAction(seenBuilding: boolean, ok: boolean, next: { state?: string } | null): "reload" | "wait" | "building" {
  if (!ok || !next) return "wait";
  if (next.state === "building") return "building";
  if (seenBuilding) return "reload";
  return "wait";
}

export function coreBuildSentences(input: { state?: string; message?: string; startedAt?: string; updatedAt?: string; now?: number }) {
  if (input.state === "failed") return [input.message || "The core build failed. This site is still on the installed version."];
  if (input.state !== "building") return [];
  const now = input.now ?? Date.now();
  const started = Date.parse(input.startedAt || "");
  const updated = Date.parse(input.updatedAt || "");
  const lines: string[] = [];
  if (Number.isFinite(started)) lines.push(elapsedSentence(now - started));
  if (input.message) lines.push(input.message);
  if (Number.isFinite(updated) && now - updated >= 45_000) lines.push("Nothing new has come back.");
  if (Number.isFinite(started) && now - started >= 4 * 60_000) lines.push("This is taking longer than usual. This site is still on the installed version.");
  return lines;
}

function elapsedSentence(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `Elapsed ${seconds} seconds.`;
  if (rest === 0) return `Elapsed ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
  return `Elapsed ${minutes} ${minutes === 1 ? "minute" : "minutes"} ${rest} seconds.`;
}
