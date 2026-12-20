import { authorContent, authorHasContent, type AuthorContent } from "@/lib/author-module";
import { authorPagePath } from "@/lib/author-path";
import { bioHtml, displayName, profileInitials, type PersonProfile } from "@/lib/profile-text";
import { contentStyleClass } from "@/lib/content-style";
import { cssDeclarations, renderTemplate, type TemplateValue } from "@/lib/html-template";
import {
  contentLinkContext,
  contentTextColor,
  frameStyle,
  heightClass,
  heightVars,
  heroStyle,
  innerSurfaceStyle,
  lineBorderStyle,
  outerBorderStyle,
  outerSurfaceStyle,
  printableModuleClass,
  printableModuleId,
} from "@/lib/hero";
import { layoutClass, moduleLayout, type ModuleLayouts } from "@/lib/module-layouts";
import { richTextAsHero } from "@/lib/rich-text";

export type AuthorView = {
  name: string;
  image: string;
  initials: string;
  bio: string;
  nameHref?: string;
};

export function authorView(profile: PersonProfile | null, fallbackName = "", link = true): AuthorView {
  const name = profile ? displayName(profile) : fallbackName.trim();
  return {
    name,
    image: profile?.imageId ? `/files/${profile.imageId}` : "",
    initials: profileInitials(name),
    bio: bioHtml(profile?.bio || ""),
    nameHref: link && profile?.id ? authorPagePath(profile.id) : "",
  };
}

export const SAMPLE_AUTHOR: AuthorView = {
  name: "Author",
  image: "",
  initials: "A",
  bio: "<p>The picture, the public name, and this bio come from the page author's account.</p>",
};

export function renderAuthorMarkup(source: string, settings: unknown, layouts: ModuleLayouts, profile: AuthorView, preview = false) {
  const content = authorContent(settings);
  if (!preview && !authorHasContent(content, profile)) return "";
  const hero = richTextAsHero(content);
  const chosen = moduleLayout(layouts, content.layout);
  const outerSurface = outerSurfaceStyle(hero);
  const innerSurface = innerSurfaceStyle(hero);
  const flags: Record<string, TemplateValue> = { layoutClass: layoutClass(chosen) };
  for (const layout of layouts.layouts) flags[layout.id] = layout.id === chosen;
  return renderTemplate(source, {
    ...flags,
    moduleId: printableModuleId(content.moduleId),
    moduleClass: printableModuleClass(content.moduleClass),
    cover: content.image || content.innerImage ? "has-cover" : "",
    heightClass: heightClass(hero),
    sectionStyle: cssDeclarations({ ...heroStyle(hero), ...heightVars(hero) }),
    overlay: Boolean(outerSurface["--sw-hero-overlay"]),
    innerOverlay: Boolean(innerSurface["--sw-inner-overlay"]),
    outerWidth: content.outer.width,
    outerStyle: cssDeclarations({ ...frameStyle(content.outer), ...outerSurface, ...outerBorderStyle(content.outerBorder) }),
    innerWidth: content.inner.width,
    innerStyle: cssDeclarations({ ...frameStyle(content.inner), ...innerSurface, ...lineBorderStyle(content.innerBorder) }),
    contentColorClass: contentTextColor(hero) ? "has-content-color" : "",
    textAlign: content.textAlign,
    textStyleClass: contentStyleClass(content.textStyle),
    linkContext: contentLinkContext(hero),
    showImage: content.showImage,
    showName: content.showName,
    showBio: content.showBio && Boolean(profile.bio),
    name: profile.name,
    nameHref: profile.nameHref || "",
    image: profile.image,
    initials: profile.initials,
    bioHtml: profile.bio,
  });
}

export type { AuthorContent };
