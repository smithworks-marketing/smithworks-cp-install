import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import { activeTheme, getSetting, setSetting, OperationError } from "@/lib/data/operations";
import { roleRank } from "@/lib/data/permissions";
import { extensionAllows, extensionSetRole } from "@/lib/extension-access";
import { enabledExtensionIds, extensionViewerRank, loadExtensionAccess } from "@/lib/extension-state";
import { loginPolicy } from "@/lib/login-access";
import { displayName } from "@/lib/profile-text";
import { canViewPage } from "@/lib/menu";
import { currentPerson } from "@/lib/session";
import { themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { fiveStarSettings, type FiveStarComments, type FiveStarSettings } from "@/lib/five-star-slot";

export { FIVE_STAR_DISPLAYS, fiveStarDisplay, fiveStarSettings, fiveStarSlot, type FiveStarComments, type FiveStarDisplay, type FiveStarSettings } from "@/lib/five-star-slot";

export const FIVE_STAR_KEY = "five_star";

export type FiveStarPersonRating = { stars: number; comment: string; name: string };

export type FiveStarPage = {
  on: boolean;
  canSee: boolean;
  canRate: boolean;
  signedIn: boolean;
  accountRequest: boolean;
  comments: FiveStarComments;
  ratedColor: string;
  emptyColor: string;
  average: number;
  count: number;
  mine: { stars: number; comment: string } | null;
  ratings: FiveStarPersonRating[];
};

const EMPTY: FiveStarPage = {
  on: false,
  canSee: false,
  canRate: false,
  signedIn: false,
  accountRequest: false,
  comments: "off",
  ratedColor: "",
  emptyColor: "",
  average: 0,
  count: 0,
  mine: null,
  ratings: [],
};

export async function readFiveStarSettings(): Promise<FiveStarSettings> {
  const raw = await getSetting(FIVE_STAR_KEY);
  if (!raw) return fiveStarSettings({});
  try {
    return fiveStarSettings(JSON.parse(raw));
  } catch {
    return fiveStarSettings({});
  }
}

export async function fiveStarThemeColors() {
  const theme = await activeTheme();
  const stored = theme ? JSON.parse(theme.settings_json || "{}") as Record<string, string> : {};
  const fields = theme ? themeFieldIndex(theme.theme_key) : new Map();
  const warning = fields.get("warning");
  const light = fields.get("light");
  return {
    ratedColor: warning ? themeValue(warning, stored) || "#ffd966" : "#ffd966",
    emptyColor: light ? themeValue(light, stored) || "#ededed" : "#ededed",
  };
}

export async function saveFiveStarSettings(input: { comments: string; ratedColor?: string; emptyColor?: string }) {
  const next = fiveStarSettings(input);
  await setSetting(FIVE_STAR_KEY, JSON.stringify(next));
  return next;
}

export async function fiveStarViewer() {
  const person = await currentPerson();
  if (!person) return { person: null, rank: roleRank("anonymous"), signedIn: false };
  const rows = await query<Array<{ email_verified: number }>>("SELECT email_verified FROM people WHERE id = ?", [person.id]);
  if (Number(rows[0]?.email_verified) === 0) return { person, rank: roleRank("anonymous"), signedIn: false };
  return { person, rank: await extensionViewerRank(person.id), signedIn: true };
}

export async function fiveStarCanSee() {
  if (!(await enabledExtensionIds()).has("five-star")) return false;
  const access = await loadExtensionAccess();
  const viewer = await fiveStarViewer();
  return extensionAllows(viewer.rank, extensionSetRole(access, "five-star", "use"));
}

export async function fiveStarTotals() {
  const rows = await query<Array<{ page_id: string; average: number; count: number }>>(
    "SELECT page_id, AVG(stars) AS average, COUNT(*) AS count FROM page_ratings GROUP BY page_id",
  );
  return new Map(rows.map((row) => [String(row.page_id), {
    average: Math.round(Number(row.average) * 10) / 10,
    count: Number(row.count),
  }]));
}

export async function fiveStarPage(pageId: string): Promise<FiveStarPage> {
  if (!(await enabledExtensionIds()).has("five-star")) return EMPTY;
  const settings = await readFiveStarSettings();
  const access = await loadExtensionAccess();
  const viewer = await fiveStarViewer();
  const canSee = extensionAllows(viewer.rank, extensionSetRole(access, "five-star", "use"));
  const canRate = viewer.signedIn && extensionAllows(viewer.rank, extensionSetRole(access, "five-star", "edit"));
  const policy = await loginPolicy();
  if (!pageId) {
    return { ...EMPTY, on: true, canSee, canRate, signedIn: viewer.signedIn, accountRequest: policy.accountRequest, comments: settings.comments, ratedColor: settings.ratedColor, emptyColor: settings.emptyColor };
  }
  const page = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE id = ?", [pageId]);
  const visible = Boolean(page[0] && page[0].status === "published" && await canViewPage(pageId, viewer.person?.id || null));
  if (!canSee || !visible) {
    return { ...EMPTY, on: true, canSee: canSee && visible, canRate: false, signedIn: viewer.signedIn, accountRequest: policy.accountRequest, comments: settings.comments, ratedColor: settings.ratedColor, emptyColor: settings.emptyColor };
  }
  const rows = await query<Array<{ person_id: string; stars: number; comment: string; first_name: string; last_name: string; public_name: string; show_public_name: number; name: string }>>(
    `SELECT r.person_id, r.stars, r.comment, p.first_name, p.last_name, p.public_name, p.show_public_name, p.name
     FROM page_ratings r
     JOIN people p ON p.id = r.person_id
     WHERE r.page_id = ?
     ORDER BY r.updated_at DESC`,
    [pageId],
  );
  const count = rows.length;
  const average = count ? Math.round((rows.reduce((sum, row) => sum + Number(row.stars), 0) / count) * 10) / 10 : 0;
  const mineRow = viewer.person ? rows.find((row) => row.person_id === viewer.person?.id) : undefined;
  const showComments = settings.comments === "display";
  return {
    on: true,
    canSee,
    canRate,
    signedIn: viewer.signedIn,
    accountRequest: policy.accountRequest,
    comments: settings.comments,
    ratedColor: settings.ratedColor,
    emptyColor: settings.emptyColor,
    average,
    count,
    mine: mineRow ? { stars: Number(mineRow.stars), comment: mineRow.comment } : null,
    ratings: showComments ? rows.map((row) => ({
      stars: Number(row.stars),
      comment: row.comment,
      name: displayName({
        firstName: row.first_name || "",
        lastName: row.last_name || "",
        publicName: row.public_name || "",
        showPublicName: Number(row.show_public_name) === 1,
        name: row.name,
      }) || "A person",
    })) : [],
  };
}

export async function saveFiveStarRating(input: { pageId: string; stars: number; comment?: string }) {
  if (!(await enabledExtensionIds()).has("five-star")) throw new OperationError("5 Star is off.");
  const viewer = await fiveStarViewer();
  if (!viewer.person || !viewer.signedIn) throw new OperationError("Sign in to leave a rating.");
  const access = await loadExtensionAccess();
  if (!extensionAllows(viewer.rank, extensionSetRole(access, "five-star", "edit"))) throw new OperationError("You cannot leave a rating.");
  const stars = Number(input.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new OperationError("Choose 1 to 5 stars.");
  const page = await query<Array<{ id: string; status: string }>>("SELECT id, status FROM pages WHERE id = ?", [input.pageId]);
  if (!page[0] || page[0].status !== "published") throw new OperationError("That page cannot be rated.");
  if (!(await canViewPage(input.pageId, viewer.person.id))) throw new OperationError("That page cannot be rated.");
  const settings = await readFiveStarSettings();
  const comment = settings.comments === "off" ? "" : String(input.comment || "").trim().slice(0, 500);
  const existing = await query<Array<{ id: string }>>("SELECT id FROM page_ratings WHERE page_id = ? AND person_id = ?", [input.pageId, viewer.person.id]);
  const now = nowIso();
  if (existing[0]) {
    await query("UPDATE page_ratings SET stars = ?, comment = ?, updated_at = ? WHERE id = ?", [stars, comment, now, existing[0].id]);
  } else {
    await query(
      "INSERT INTO page_ratings (id, page_id, person_id, stars, comment, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [createId(), input.pageId, viewer.person.id, stars, comment, now, now],
    );
  }
  return fiveStarPage(input.pageId);
}
