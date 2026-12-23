import { authorContent } from "@/lib/author-module";
import { cardsContent } from "@/lib/cards-module";
import { formModuleContent } from "@/lib/form-module";
import { heroContent } from "@/lib/hero";
import { listingSettings } from "@/lib/page-instances";
import { mediaContent } from "@/lib/media-module";
import { blankTemplate, type PageTemplateContent } from "@/lib/page-template";
import { richTextContent } from "@/lib/rich-text";

export const STARTER_IMAGE_NAMES = {
  hero: "sw-default-hero.jpg",
  design: "sw-default-card-strategy.jpg",
  build: "sw-default-card-websites.jpg",
  handoff: "sw-default-card-workshop.jpg",
} as const;

export type StarterImages = {
  hero?: string;
  design?: string;
  build?: string;
  handoff?: string;
  formId?: string;
};

function sampleCard(name: string, image: string, heading: string, text: string) {
  return {
    name,
    image,
    headings: [{ text: heading, level: "h2" }],
    text: `<p>${text}</p>`,
    buttons: [{ text: "Learn more", link: "/", style: "outline-primary" }],
  };
}

export function starterPage(images: StarterImages = {}): PageTemplateContent {
  const page = blankTemplate();
  page.hero = {
    ...heroContent({
      textColor: "white",
      image: images.hero || "",
      anchor: "center center",
      overlay: { brand: "black", hex: "", opacity: "55" },
      headings: [{ text: "Websites that stay easy to run", level: "h1" }],
      text: "<p>Smithworks designs and builds sites a team can keep. This page starts finished, so the hero, the cards, the writing, and the form can be judged together.</p>",
      buttons: [
        { text: "See the work", link: "/", style: "primary" },
        { text: "Talk with us", link: "/", style: "outline-white" },
      ],
    }),
    heading: "Websites that stay easy to run",
    headingLevel: "h1",
    link: "/",
  };
  page.cards = cardsContent({
    headings: [{ text: "What the work includes", level: "h2" }],
    text: "<p>Three cards share one style. Each one keeps its own picture, heading, and button.</p>",
    cardStyle: {
      columnBackground: { brand: "light", hex: "", opacity: "100" },
      boxSpace: { marginTop: "0", marginBottom: "0", padTop: "20", padRight: "20", padBottom: "20", padLeft: "20" },
    },
    cards: [
      sampleCard("Design", images.design || "", "Design", "Type, color, and space set before the page is filled in."),
      sampleCard("Build", images.build || "", "Build", "Pages, forms, and files in one place, ready for the next edit."),
      sampleCard("Hand off", images.handoff || "", "Hand off", "A site the team can change without starting over."),
    ],
  });
  page.richText = richTextContent({
    headings: [{ text: "From the first screen to the last", level: "h2" }],
    text: "<p>The hero carries the picture. Three cards follow, then this writing, then the contact form. Each of those is a setting on its module.</p>",
  });
  page.form = formModuleContent({
    formId: images.formId || "",
    moduleId: "contact",
    headings: [{ text: "Start a conversation", level: "h2" }],
    text: "<p>Tell us what you are working on. The fields are the contact form.</p>",
  });
  page.formId = page.form.formId;
  return page;
}

const CONTENT_HEIGHT = { height: "default", custom: "200", align: "middle" };
const HERO_HEIGHT = { height: "custom", custom: "700", align: "middle" };

export type PortalImages = {
  hero: string;
  pages: string;
  dashboards: string;
  people: string;
  formId: string;
};

function portalCard(name: string, image: string, heading: string, text: string, link: string, label: string) {
  return {
    name,
    image,
    headings: [{ text: heading, level: "h3" }],
    text: `<p>${text}</p>`,
    buttons: [{ text: label, link, style: "primary" }],
  };
}

export function portalModules(images: PortalImages) {
  const hero = heroContent({
    textColor: "white",
    textAlign: "left",
    image: images.hero,
    anchor: "center center",
    overlay: { brand: "black", hex: "", opacity: "55" },
    height: HERO_HEIGHT,
    headings: [{ text: "A site your team can run", level: "h1" }],
    text: "<p>Pages, forms, email, and dashboards live in one place. The theme sets the look. The people who keep the site change the content.</p>",
    buttons: [
      { text: "Open dashboards", link: "/dashboard", style: "primary" },
      { text: "Send a note", link: "/#contact", style: "outline-white" },
    ],
  });
  const cards = cardsContent({
    height: CONTENT_HEIGHT,
    headings: [{ text: "What you can do here", level: "h2" }],
    text: "<p>Each part of this page is a module. Change the picture, the heading, or the button, and the next page that copies the module starts from there.</p>",
    perRowXl: "3",
    cardStyle: {
      columnBackground: { brand: "light", hex: "", opacity: "100" },
      boxSpace: { marginTop: "0", marginBottom: "0", padTop: "20", padRight: "20", padBottom: "20", padLeft: "20" },
    },
    cards: [
      portalCard("Pages", images.pages, "Pages", "A page is a stack of modules. The hero, the cards, the picture, the writing, and the form each keep their own settings.", "/#Media-1", "See the picture"),
      portalCard("Dashboards", images.dashboards, "Dashboards", "Staff open a home made of panels. Notices, shortcuts, and charts stay inside the height you set.", "/dashboard", "Open dashboards"),
      portalCard("People", images.people, "People and mail", "Roles decide who can edit. Forms and password mail go out, and the messages that must arrive stay on.", "/#contact", "Write to us"),
    ],
  });
  const media = mediaContent({
    layout: "media-right",
    mediaKind: "image",
    mediaFile: images.pages,
    height: CONTENT_HEIGHT,
    headings: [{ text: "The theme stays in charge", level: "h2" }],
    text: "<p>Buttons, fields, and type come from the theme. This picture sits beside the writing, the same way the text and media module does.</p>",
    buttons: [{ text: "Send a note", link: "/#contact", style: "primary" }],
  });
  const richText = richTextContent({
    height: CONTENT_HEIGHT,
    headings: [{ text: "From the first screen to the form", level: "h2" }],
    text: "<p>The hero is 700 pixels tall, with the writing in the middle. Cards, the picture, and the form follow their content, which is how those modules start. Recent articles sit above the form when a post is published.</p>",
  });
  const listing = listingSettings({
    height: CONTENT_HEIGHT,
    headings: [{ text: "Recent articles", level: "h2" }],
    text: "<p>Posts from the blog. Three cards, with the picture, the title, and a way to keep reading.</p>",
    source: "kind:blog",
    limit: "3",
    display: "cards",
    perRowXl: "3",
    showImage: true,
    showTitle: true,
    showText: true,
    showAuthor: true,
    showTags: true,
    showDate: true,
    showButton: true,
    buttonLabel: "Read More",
    linkCard: true,
  });
  const author = authorContent({ height: CONTENT_HEIGHT });
  const form = formModuleContent({
    height: CONTENT_HEIGHT,
    formId: images.formId,
    moduleId: "contact",
    headings: [{ text: "Start a conversation", level: "h2" }],
    text: "<p>Tell us what you are setting up. The fields are the contact form.</p>",
    buttonAlign: "left",
  });
  return { hero, cards, media, "rich-text": richText, listing, author, form };
}
