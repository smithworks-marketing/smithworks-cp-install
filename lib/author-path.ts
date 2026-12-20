import { directoryHref } from "@/lib/directory-match";

export function authorPagePath(authorId: string) {
  return directoryHref({ author: authorId });
}
