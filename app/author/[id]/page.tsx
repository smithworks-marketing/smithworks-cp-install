import { notFound, redirect } from "next/navigation";
import { authorPagePath } from "@/lib/author-path";

export default async function AuthorPages({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) notFound();
  redirect(authorPagePath(id));
}
