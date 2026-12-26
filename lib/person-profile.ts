import { query } from "@/lib/data/db";
import { nowIso } from "@/lib/data/ids";
import { bioHtml, type PersonProfile } from "@/lib/profile-text";

export { bioHtml, displayName, profileInitials, type PersonProfile } from "@/lib/profile-text";

export async function getPersonProfile(id: string) {
  const rows = await query<Array<{
    id: string;
    email: string;
    name: string;
    first_name: string;
    last_name: string;
    public_name: string;
    show_public_name: number;
    image_id: string | null;
    bio: string | null;
  }>>(
    "SELECT id, email, name, first_name, last_name, public_name, show_public_name, image_id, bio FROM people WHERE id = ?",
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    firstName: row.first_name || "",
    lastName: row.last_name || "",
    publicName: row.public_name || "",
    showPublicName: Number(row.show_public_name) === 1,
    imageId: row.image_id || "",
    bio: row.bio || "",
  } satisfies PersonProfile;
}

export async function savePersonProfile(id: string, input: {
  firstName: string;
  lastName: string;
  publicName: string;
  showPublicName: boolean;
  imageId?: string;
  email?: string;
  bio: string;
}) {
  const firstName = input.firstName.trim().slice(0, 100);
  const lastName = input.lastName.trim().slice(0, 100);
  const publicName = input.publicName.trim().slice(0, 100);
  const name = [firstName, lastName].filter(Boolean).join(" ") || publicName;
  const sets = ["first_name = ?", "last_name = ?", "public_name = ?", "show_public_name = ?", "bio = ?", "name = ?", "updated_at = ?"];
  const params: Array<string | number | null> = [firstName, lastName, publicName, input.showPublicName ? 1 : 0, bioHtml(input.bio), name, nowIso()];
  if (input.imageId !== undefined) {
    sets.push("image_id = ?");
    params.push(input.imageId || null);
  }
  if (input.email) {
    sets.push("email = ?");
    params.push(input.email);
  }
  params.push(id);
  await query(`UPDATE people SET ${sets.join(", ")} WHERE id = ?`, params);
}
