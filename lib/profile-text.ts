import sanitizeHtml from "sanitize-html";

export type PersonProfile = {
  id: string;
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  publicName: string;
  showPublicName: boolean;
  imageId: string;
  bio: string;
};

export function displayName(person: { firstName: string; lastName: string; publicName: string; showPublicName: boolean; name?: string }) {
  if (person.showPublicName && person.publicName.trim()) return person.publicName.trim();
  const full = [person.firstName, person.lastName].map((part) => part.trim()).filter(Boolean).join(" ");
  return full || String(person.name || "").trim();
}

export function profileInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = `${parts[0]?.[0] || ""}${parts[1]?.[0] || ""}`.toUpperCase();
  return letters || "?";
}

export function bioHtml(value: string) {
  const prepared = String(value || "")
    .replace(/<div\b[^>]*>/gi, "<p>")
    .replace(/<\/div>/gi, "</p>")
    .replace(/<br\s*\/?>/gi, "</p><p>");
  return sanitizeHtml(prepared, {
    allowedTags: ["p", "strong", "em", "u", "b", "i", "a", "br"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      b: "strong",
      i: "em",
      h1: "p",
      h2: "p",
      h3: "p",
      h4: "p",
      h5: "p",
      h6: "p",
      a: (_tag, attribs) => {
        const href = String(attribs.href || "").trim();
        const next: Record<string, string> = {};
        if (href) next.href = href;
        if (attribs.target === "_blank") {
          next.target = "_blank";
          next.rel = "noopener noreferrer";
        }
        return { tagName: "a", attribs: next };
      },
    },
  }).replace(/<p>\s*<\/p>/g, "").trim();
}
