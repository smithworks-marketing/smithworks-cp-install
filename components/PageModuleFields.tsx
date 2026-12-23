import { CardsModuleEditor } from "@/components/CardsModuleEditor";
import { FormModuleEditor } from "@/components/FormModuleEditor";
import { HeroEditor } from "@/components/HeroEditor";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { RichTextModuleEditor } from "@/components/RichTextModuleEditor";
import type { ModuleLayouts } from "@/lib/module-layouts";
import { pageRichText, type PageTemplateContent } from "@/lib/page-template";

export function pageModuleFields({
  content,
  libraryFiles,
  libraryFolders,
  canDelete,
  swatches,
  defaultFontSize,
  themeVars,
  layouts,
  formLayouts,
  mediaLayouts,
  cardsLayouts,
  richTextLayouts,
  tables,
  forms,
  body,
  pages = [],
}: {
  content: PageTemplateContent;
  libraryFiles: LibraryFile[];
  libraryFolders: LibraryFolder[];
  canDelete: boolean;
  swatches: Array<{ id: string; label: string; value: string }>;
  defaultFontSize: number;
  themeVars: Record<string, string>;
  layouts: ModuleLayouts;
  formLayouts: ModuleLayouts;
  mediaLayouts: ModuleLayouts;
  cardsLayouts: ModuleLayouts;
  richTextLayouts: ModuleLayouts;
  tables: Array<{ id: string; name: string }>;
  forms: Array<{ id: string; title: string }>;
  body: string;
  pages?: Array<{ id: string; title: string; address: string; status: string }>;
}) {
  return [
    { id: "hero", label: "Hero", fields: (
      <HeroEditor
        hero={content.hero}
        layouts={layouts}
        files={libraryFiles}
        folders={libraryFolders}
        canDelete={canDelete}
        swatches={swatches}
        defaultFontSize={defaultFontSize}
        themeVars={themeVars}
        pages={pages}
      />
    ) },
    { id: "cards", label: "Cards", fields: (
      <CardsModuleEditor
        content={content.cards}
        layouts={cardsLayouts}
        files={libraryFiles}
        folders={libraryFolders}
        canDelete={canDelete}
        swatches={swatches}
        defaultFontSize={defaultFontSize}
        themeVars={themeVars}
        pages={pages}
      />
    ) },
    { id: "rich-text", label: "Rich text", fields: (
      <RichTextModuleEditor
        content={pageRichText(content, body)}
        layouts={richTextLayouts}
        files={libraryFiles}
        folders={libraryFolders}
        canDelete={canDelete}
        swatches={swatches}
        defaultFontSize={defaultFontSize}
        themeVars={themeVars}
      />
    ) },
    { id: "form", label: "Form", fields: (
      <FormModuleEditor content={content.form} forms={forms} layouts={formLayouts} files={libraryFiles} folders={libraryFolders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} themeVars={themeVars} />
    ) },
  ];
}
