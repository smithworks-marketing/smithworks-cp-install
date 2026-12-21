import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

const ANNOUNCEMENT_COLUMNS = "id, title, body, link_path, surface, show_on_pages, created_at, starts_at, ends_at, detail_html, buttons_json";

export type AnnouncementRecord = {
  id: string;
  title: string;
  body: string;
  link_path: string;
  surface: string;
  show_on_pages: number;
  created_at: string;
  starts_at: string;
  ends_at: string;
  detail_html: string | null;
  buttons_json: string | null;
};

export async function saveAnnouncement(input: { title: string; body: string; detail: string; buttons: string; startsAt: string; endsAt: string; linkPath?: string; surface?: string; showOnPages?: boolean }) {
  const id = createId();
  await query(
    `INSERT INTO announcements (id, title, body, detail_html, buttons_json, starts_at, ends_at, excluded_json, created_at, link_path, surface, show_on_pages)
     VALUES (?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?)`,
    [id, input.title, input.body, input.detail, input.buttons, input.startsAt, input.endsAt, nowIso(), input.linkPath || "", input.surface || "public", input.showOnPages === false ? 0 : 1],
  );
  return id;
}

export async function updateAnnouncement(id: string, input: { title: string; body: string; detail: string; buttons: string; startsAt: string; endsAt: string; linkPath?: string; surface?: string; showOnPages?: boolean }) {
  await query(
    `UPDATE announcements
     SET title = ?, body = ?, detail_html = ?, buttons_json = ?, starts_at = ?, ends_at = ?, link_path = ?, surface = ?, show_on_pages = ?
     WHERE id = ?`,
    [input.title, input.body, input.detail, input.buttons, input.startsAt, input.endsAt, input.linkPath || "", input.surface || "public", input.showOnPages === false ? 0 : 1, id],
  );
}

export async function getAnnouncement(id: string) {
  const rows = await query<AnnouncementRecord[]>(`SELECT ${ANNOUNCEMENT_COLUMNS} FROM announcements WHERE id = ?`, [id]);
  return rows[0] || null;
}

export async function deleteAnnouncement(id: string) {
  await query("DELETE FROM announcement_reads WHERE announcement_id = ?", [id]);
  await query("DELETE FROM announcement_dismissals WHERE announcement_id = ?", [id]);
  await query("DELETE FROM announcements WHERE id = ?", [id]);
}

export async function listAnnouncements() {
  return query<AnnouncementRecord[]>(`SELECT ${ANNOUNCEMENT_COLUMNS} FROM announcements ORDER BY created_at DESC`);
}

export async function activeAnnouncements(now = nowIso()) {
  return query<AnnouncementRecord[]>(
    `SELECT ${ANNOUNCEMENT_COLUMNS} FROM announcements WHERE starts_at <= ? AND ends_at >= ? ORDER BY starts_at`,
    [now, now],
  );
}

export async function panelAnnouncements(now = nowIso()) {
  return query<AnnouncementRecord[]>(
    `SELECT ${ANNOUNCEMENT_COLUMNS} FROM announcements WHERE starts_at <= ? ORDER BY created_at DESC`,
    [now],
  );
}

export async function dismissAnnouncement(personId: string, announcementId: string, day: string) {
  await query(
    `INSERT INTO announcement_dismissals (person_id, announcement_id, day) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE day = VALUES(day)`,
    [personId, announcementId, day],
  );
}

export async function announcementDismissedIds(personId: string, day: string) {
  const rows = await query<Array<{ announcement_id: string }>>(
    "SELECT announcement_id FROM announcement_dismissals WHERE person_id = ? AND day = ?",
    [personId, day],
  );
  return rows.map((row) => row.announcement_id);
}

export async function markAnnouncementRead(personId: string, announcementId: string) {
  await query(
    `INSERT INTO announcement_reads (person_id, announcement_id, read_at) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE read_at = read_at`,
    [personId, announcementId, nowIso()],
  );
}

export async function markAnnouncementUnread(personId: string, announcementId: string) {
  await query("DELETE FROM announcement_reads WHERE person_id = ? AND announcement_id = ?", [personId, announcementId]);
}

export async function announcementReadIds(personId: string) {
  const rows = await query<Array<{ announcement_id: string }>>(
    "SELECT announcement_id FROM announcement_reads WHERE person_id = ?",
    [personId],
  );
  return rows.map((row) => row.announcement_id);
}
