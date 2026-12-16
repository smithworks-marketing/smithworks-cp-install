"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent as ReactDragEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { LibraryFile, LibraryFolder } from "@/components/FilePicker";
import { FieldHelp } from "@/components/FieldHelp";
import { RichTextEditor, type Swatch } from "@/components/RichTextEditor";
import { PanelTips } from "@/components/PanelTips";
import { Group } from "@/components/ModuleGroup";
import { PublicFormFields } from "@/components/PublicForm";
import { PREVIEW_WIDTH, type PreviewSize } from "@/components/EditorPreview";
import { updateFormAction } from "@/app/admin/actions";
import { FORM_FIELD_TYPES, formDropMoves, propertiesReturn, type FormField, type FormSection } from "@/lib/form-fields";

const CHOICES = new Set(["select", "radio", "checkbox"]);
const PLACEHOLDERS = new Set(["text", "email", "tel", "textarea", "number", "date"]);

function Grip() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path fill="currentColor" d="M4 2h2v2H4zm4 0h2v2H8zM4 6h2v2H4zm4 0h2v2H8zM4 10h2v2H4zm4 0h2v2H8z" />
    </svg>
  );
}

function snapshot(value: { title: string; success: string; thankYou: string; page: string; parameter: string; url: string; notify: string; confirm: boolean; visitorEmail: string; teamEmail: string; organizationId: string; ownerId: string; teamId: string; sections: FormSection[] }) {
  return JSON.stringify(value);
}

function sectionClass(section: FormSection) {
  return ["sw-form-section", section.lg === 2 ? "is-lg-2" : "", section.md === 2 ? "is-md-2" : "", section.sm === 2 ? "is-sm-2" : ""].filter(Boolean).join(" ");
}

type DragItem = { kind: "field" | "section"; id: string };
type DropSpot = { kind: "field" | "section"; sectionId: string; beforeId: string | null };

function typeLabel(id: string) {
  return FORM_FIELD_TYPES.find((item) => item.id === id)?.label || "Text";
}

export function FormStudio({
  formId,
  initial,
  pages,
  properties,
  emails = [],
  mailOn = false,
  mailReady = false,
  contactReady = false,
  bootstrapCss,
  themeCss,
  fontCss,
  vars,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize,
  error,
  choices = { organizations: [], people: [], teams: [] },
}: {
  formId: string;
  initial: { title: string; success: string; thankYou: string; page: string; parameter: string; url: string; notify: string; confirm: boolean; visitorEmail: string; teamEmail: string; organizationId: string; ownerId: string; teamId: string; sections: FormSection[] };
  choices?: { organizations: Array<{ id: string; name: string }>; people: Array<{ id: string; name: string; email: string }>; teams: Array<{ id: string; name: string }> };
  emails?: Array<{ id: string; title: string; type: string }>;
  mailOn?: boolean;
  mailReady?: boolean;
  contactReady?: boolean;
  pages: Array<{ path: string; title: string; status?: string }>;
  properties: Array<{ id: string; label: string; type: string; options: string[]; archived?: boolean }>;
  bootstrapCss: string;
  themeCss: string;
  fontCss: string;
  vars: CSSProperties;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize: number;
  error?: string;
}) {
  const start = useRef(snapshot(initial));
  const [title, setTitle] = useState(initial.title);
  const [success, setSuccess] = useState(initial.success);
  const [thankYou, setThankYou] = useState(initial.thankYou);
  const [page, setPage] = useState(initial.page);
  const [parameter, setParameter] = useState(initial.parameter);
  const [url, setUrl] = useState(initial.url);
  const [notify, setNotify] = useState(initial.notify);
  const [confirm, setConfirm] = useState(initial.confirm);
  const [visitorEmail, setVisitorEmail] = useState(initial.visitorEmail);
  const [teamEmail, setTeamEmail] = useState(initial.teamEmail);
  const [organizationId, setOrganizationId] = useState(initial.organizationId || "");
  const [ownerId, setOwnerId] = useState(initial.ownerId || "");
  const [teamId, setTeamId] = useState(initial.teamId || "");
  const [sections, setSections] = useState<FormSection[]>(initial.sections.length ? initial.sections : [{ id: "section-1", lg: 1, md: 1, sm: 1, fields: [] }]);
  const [selected, setSelected] = useState("");
  const [sectionPanel, setSectionPanel] = useState("");
  const dragRef = useRef<DragItem | null>(null);
  const dropRef = useRef<DropSpot | null>(null);
  const sectionsRef = useRef(sections);
  const stageRef = useRef<HTMLDivElement>(null);
  sectionsRef.current = sections;
  const [addProperty, setAddProperty] = useState("");
  const [notice, setNotice] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const nextInput = useRef<HTMLInputElement>(null);
  const leaveButton = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState<PreviewSize>("xl");
  const [sideWidth, setSideWidth] = useState(360);
  const sideDrag = useRef(360);
  const current = snapshot({ title, success, thankYou, page, parameter, url, notify, confirm, visitorEmail, teamEmail, organizationId, ownerId, teamId, sections });
  const dirty = current !== start.current;
  const usedProperties = useMemo(() => new Set(sections.flatMap((section) => section.fields.map((item) => item.property).filter(Boolean))), [sections]);
  const selectedField = sections.flatMap((section) => section.fields).find((item) => item.id === selected) || null;
  const selectedSection = sections.find((section) => section.id === sectionPanel) || null;
  const selectedSectionIndex = sections.findIndex((section) => section.id === sectionPanel);

  useEffect(() => {
    const stored = Number(localStorage.getItem("swcp-editor-side"));
    if (stored >= 360 && stored <= 650) {
      sideDrag.current = stored;
      setSideWidth(stored);
    }
  }, []);

  function resizeBy(next: number) {
    const width = Math.min(650, Math.max(360, next));
    sideDrag.current = width;
    setSideWidth(width);
    localStorage.setItem("swcp-editor-side", String(width));
  }

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const origin = sideDrag.current;
    function move(ev: PointerEvent) { resizeBy(origin + ev.clientX - startX); }
    function stop() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
  }

  function patchField(id: string, patch: Partial<FormField>) {
    setSections((currentSections) => currentSections.map((section) => ({
      ...section,
      fields: section.fields.map((item) => item.id === id ? { ...item, ...patch } : item),
    })));
  }

  function removeField() {
    if (!selected) return;
    setSections((currentSections) => currentSections.map((section) => ({
      ...section,
      fields: section.fields.filter((entry) => entry.id !== selected),
    })));
    setSelected("");
  }

  function openField(id: string) {
    setSectionPanel("");
    setSelected(id);
  }

  function openSection(id: string) {
    setSelected("");
    setSectionPanel(id);
  }

  function clearStageSelection(event: { target: EventTarget | null }) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".form-section") || target.closest(".form-stage-field")) return;
    setSelected("");
    setSectionPanel("");
  }

  function propertyFor(id: string) {
    return properties.find((item) => item.id === id);
  }

  function offered(current = "") {
    return properties.filter((item) => !item.archived || item.id === current);
  }

  function shaped(field: FormField): FormField {
    const property = propertyFor(field.property);
    if (!property) return field;
    return { ...field, type: property.type, options: property.options.length ? property.options : (CHOICES.has(property.type) ? ["First", "Second"] : []) };
  }

  function chooseProperty(id: string, propertyId: string, placeholder: string) {
    const property = propertyFor(propertyId);
    if (!property) return;
    const options = property.options.length ? property.options : (CHOICES.has(property.type) ? ["First", "Second"] : []);
    patchField(id, {
      property: property.id,
      name: property.id,
      type: property.type,
      options,
      placeholder: PLACEHOLDERS.has(property.type) ? placeholder : "",
    });
  }

  function manageProperties(event: { preventDefault: () => void }) {
    event.preventDefault();
    if (sections.some((section) => section.fields.some((field) => !field.property))) {
      setNotice("Choose a property for each field.");
      return;
    }
    setNotice("");
    if (nextInput.current) nextInput.current.value = propertiesReturn(formId);
    if (!leaveButton.current) return;
    leaveButton.current.disabled = false;
    formRef.current?.requestSubmit(leaveButton.current);
    leaveButton.current.disabled = true;
  }

  function addField() {
    const property = propertyFor(addProperty);
    if (!property || usedProperties.has(property.id)) return;
    const id = crypto.randomUUID();
    const options = property.options.length ? property.options : (CHOICES.has(property.type) ? ["First", "Second"] : []);
    const field: FormField = {
      id,
      name: property.id,
      label: property.label,
      type: property.type,
      property: property.id,
      help: "",
      placeholder: "",
      required: true,
      options,
    };
    setSections((currentSections) => {
      const list = currentSections.length ? currentSections : [{ id: crypto.randomUUID(), lg: 1 as const, md: 1 as const, sm: 1 as const, fields: [] }];
      const last = list.length - 1;
      return list.map((section, index) => index === last ? { ...section, fields: [...section.fields, field] } : section);
    });
    setAddProperty("");
  }

  function addSection() {
    const id = crypto.randomUUID();
    setSections((currentSections) => [...currentSections, { id, lg: 1, md: 1, sm: 1, fields: [] }]);
    openSection(id);
  }

  function removeSection(id: string) {
    setSectionPanel("");
    setSections((currentSections) => {
      if (currentSections.length < 2) return currentSections;
      const index = currentSections.findIndex((section) => section.id === id);
      if (index < 0) return currentSections;
      const fields = currentSections[index].fields;
      const next = currentSections.filter((section) => section.id !== id);
      const target = index === 0 ? 0 : index - 1;
      next[target] = { ...next[target], fields: index === 0 ? [...fields, ...next[target].fields] : [...next[target].fields, ...fields] };
      return next;
    });
  }

  function setColumns(id: string, key: "lg" | "md" | "sm", value: 1 | 2) {
    setSections((currentSections) => currentSections.map((section) => section.id === id ? { ...section, [key]: value } : section));
  }

  function moveField(fieldId: string, sectionId: string, beforeId: string | null) {
    setSections((currentSections) => {
      let moving: FormField | null = null;
      const stripped = currentSections.map((section) => ({
        ...section,
        fields: section.fields.filter((field) => {
          if (field.id !== fieldId) return true;
          moving = field;
          return false;
        }),
      }));
      if (!moving) return currentSections;
      return stripped.map((section) => {
        if (section.id !== sectionId) return section;
        const fields = [...section.fields];
        const index = beforeId ? fields.findIndex((field) => field.id === beforeId) : fields.length;
        fields.splice(index < 0 ? fields.length : index, 0, moving as FormField);
        return { ...section, fields };
      });
    });
  }

  function moveSection(fromId: string, beforeId: string | null) {
    if (!fromId || fromId === beforeId) return;
    setSections((currentSections) => {
      const next = [...currentSections];
      const from = next.findIndex((section) => section.id === fromId);
      if (from < 0) return currentSections;
      const [item] = next.splice(from, 1);
      const target = beforeId ? next.findIndex((section) => section.id === beforeId) : next.length;
      next.splice(target < 0 ? next.length : target, 0, item);
      return next;
    });
  }

  function stageNode() {
    return stageRef.current || document.querySelector(".form-stage");
  }

  function mark(selector: string, names: string[]) {
    const node = stageNode()?.querySelector(selector) || document.querySelector(selector);
    names.forEach((name) => node?.classList.add(name));
  }

  function paintDrop(drag: DragItem | null, spot: DropSpot | null) {
    const stage = stageNode();
    stage?.querySelectorAll(".is-dragging, .is-drop-before, .is-shift, .is-drop-after, .is-shift-end").forEach((node) => {
      node.classList.remove("is-dragging", "is-drop-before", "is-shift", "is-drop-after", "is-shift-end");
    });
    stage?.classList.toggle("is-section-drag", drag?.kind === "section");
    if (!drag) return;
    const dragging = drag.kind === "field" ? `[data-field-id="${CSS.escape(drag.id)}"]` : `[data-section-id="${CSS.escape(drag.id)}"]`;
    mark(dragging, ["is-dragging"]);
    if (!spot) return;
    const shifting = formDropMoves(sectionsRef.current, drag, spot);
    if (spot.kind === "field" && spot.beforeId) mark(`[data-field-id="${CSS.escape(spot.beforeId)}"]`, shifting ? ["is-drop-before", "is-shift"] : ["is-drop-before"]);
    if (spot.kind === "field" && !spot.beforeId) mark(`[data-section-id="${CSS.escape(spot.sectionId)}"] .sw-form-section`, shifting ? ["is-drop-after", "is-shift-end"] : ["is-drop-after"]);
    if (spot.kind === "section" && spot.beforeId) mark(`[data-section-id="${CSS.escape(spot.beforeId)}"]`, shifting ? ["is-drop-before", "is-shift"] : ["is-drop-before"]);
    if (spot.kind === "section" && !spot.beforeId) mark(`[data-section-id="${CSS.escape(spot.sectionId)}"]`, shifting ? ["is-drop-after", "is-shift-end"] : ["is-drop-after"]);
  }

  function aim(next: DropSpot) {
    const currentSpot = dropRef.current;
    if (currentSpot && currentSpot.kind === next.kind && currentSpot.sectionId === next.sectionId && currentSpot.beforeId === next.beforeId) return;
    dropRef.current = next;
    paintDrop(dragRef.current, next);
  }

  function startDrag(event: ReactDragEvent<HTMLElement>, kind: DragItem["kind"], id: string) {
    event.stopPropagation();
    const next = { kind, id };
    dragRef.current = next;
    document.body.dataset.formDrag = id;
    paintDrop(next, null);
    try {
      event.dataTransfer.setData("text/plain", id);
      event.dataTransfer.effectAllowed = "move";
      const origin = event.target instanceof Element ? event.target : null;
      const card = origin?.closest(kind === "field" ? ".form-stage-field" : ".form-section");
      if (card instanceof HTMLElement) event.dataTransfer.setDragImage(card, 24, 16);
    } catch {
      // The drop line still tracks when the browser blocks the drag image.
    }
  }

  function endDrag() {
    dragRef.current = null;
    dropRef.current = null;
    delete document.body.dataset.formDrag;
    paintDrop(null, null);
  }

  function finishDrop(event: ReactDragEvent<HTMLElement>) {
    event.preventDefault();
    const currentDrag = dragRef.current;
    const spot = dropRef.current;
    endDrag();
    if (!currentDrag || !spot) return;
    if (currentDrag.kind === "field" && spot.kind === "field") moveField(currentDrag.id, spot.sectionId, spot.beforeId);
    if (currentDrag.kind === "section" && spot.kind === "section") moveSection(currentDrag.id, spot.beforeId);
  }

  function fieldSpot(sectionId: string, fieldId: string, event: DragEvent, box: HTMLElement): DropSpot {
    const rect = box.getBoundingClientRect();
    if (event.clientY < rect.top + rect.height / 2) return { kind: "field", sectionId, beforeId: fieldId };
    const section = sectionsRef.current.find((item) => item.id === sectionId);
    const index = section ? section.fields.findIndex((item) => item.id === fieldId) : -1;
    const next = section && index >= 0 ? section.fields[index + 1]?.id || null : null;
    return { kind: "field", sectionId, beforeId: next };
  }

  function sectionSpot(sectionId: string, event: DragEvent, box: HTMLElement): DropSpot {
    const rect = box.getBoundingClientRect();
    if (event.clientY < rect.top + rect.height / 2) return { kind: "section", sectionId, beforeId: sectionId };
    const index = sectionsRef.current.findIndex((item) => item.id === sectionId);
    const next = index >= 0 ? sectionsRef.current[index + 1]?.id || null : null;
    return { kind: "section", sectionId, beforeId: next };
  }

  const dragListen = useRef({
    start(event: DragEvent) {
      document.body.dataset.formListen = "yes";
      const handle = event.target instanceof Element ? event.target.closest(".nav-menu-handle") : null;
      if (!(handle instanceof HTMLElement)) return;
      const section = handle.closest(".form-section");
      const sectionId = section?.getAttribute("data-section-id") || "";
      if (handle.closest(".form-section-tools")) {
        if (sectionId) startDrag(event as unknown as ReactDragEvent<HTMLElement>, "section", sectionId);
        return;
      }
      const field = handle.closest(".form-stage-field");
      const fieldId = field?.getAttribute("data-field-id") || "";
      if (fieldId) startDrag(event as unknown as ReactDragEvent<HTMLElement>, "field", fieldId);
    },
    over(event: DragEvent) {
      const current = dragRef.current;
      if (!current || !(event.target instanceof Element)) return;
      const section = event.target.closest(".form-section");
      if (!(section instanceof HTMLElement)) return;
      const sectionId = section.getAttribute("data-section-id") || "";
      if (current.kind === "section") {
        event.preventDefault();
        aim(sectionSpot(sectionId, event, section));
        return;
      }
      const field = event.target.closest(".form-stage-field");
      if (field instanceof HTMLElement) {
        event.preventDefault();
        aim(fieldSpot(sectionId, field.getAttribute("data-field-id") || "", event, field));
        return;
      }
      event.preventDefault();
      const first = section.querySelector(".form-stage-field");
      const beforeFirst = first instanceof HTMLElement && event.clientY < first.getBoundingClientRect().top;
      const fields = sectionsRef.current.find((item) => item.id === sectionId)?.fields || [];
      aim({ kind: "field", sectionId, beforeId: beforeFirst ? fields[0]?.id || null : null });
    },
    drop(event: DragEvent) {
      finishDrop(event as unknown as ReactDragEvent<HTMLElement>);
    },
    end() {
      endDrag();
    },
  });

  return (
    <form ref={formRef} action={updateFormAction} className="editor-studio" style={{ "--editor-side": `${sideWidth}px` } as CSSProperties}>
      <PanelTips />
      <input type="hidden" name="id" value={formId} />
      <input type="hidden" name="next" ref={nextInput} defaultValue="" />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="success" value={success} />
      <input type="hidden" name="page" value={page} />
      <input type="hidden" name="parameter" value={parameter} />
      <input type="hidden" name="url" value={url} />
      <input type="hidden" name="notify" value={notify} />
      <input type="hidden" name="contactOrganization" value={organizationId} />
      <input type="hidden" name="contactOwner" value={ownerId} />
      <input type="hidden" name="contactTeam" value={teamId} />
      <input type="hidden" name="confirm" value={mailOn ? (visitorEmail ? "1" : "") : confirm ? "1" : ""} />
      {mailOn ? <input type="hidden" name="visitorEmail" value={visitorEmail} /> : null}
      {mailOn ? <input type="hidden" name="teamEmail" value={teamEmail} /> : null}
      <input type="hidden" name="fields" value={JSON.stringify({ sections })} />
      <input type="hidden" name="thankYou" value={thankYou} />
      <aside className="editor-side">
        {selectedField ? (
          <>
            <p className="editor-crumb">
              <button type="button" onClick={() => { setSelected(""); setSectionPanel(""); }}>Form contents</button>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{selectedField.label || "Field"}</span>
            </p>
            {error ? <p className="error">{error}</p> : null}
            {notice ? <p className="error">{notice}</p> : null}
            <Group id="field-settings" title="Field" help="This field uses a property. The type and the options come from that property. Save form writes the form.">
              <p className="label-row"><label htmlFor="field-property">Property</label><FieldHelp label="Property" text="Every field uses a property. The field type and the options come from that property." /></p>
              <select id="field-property" value={selectedField.property} onChange={(event) => chooseProperty(selectedField.id, event.target.value, selectedField.placeholder)}>
                {selectedField.property ? null : <option value="">Choose a property</option>}
                {offered(selectedField.property).map((item) => (
                  <option key={item.id} value={item.id} disabled={item.id !== selectedField.property && usedProperties.has(item.id)}>{item.archived ? `${item.label} (archived)` : item.label}</option>
                ))}
              </select>
              <p><a href={propertiesReturn(formId)} onClick={manageProperties}>Manage properties</a></p>
              <p className="label-row"><label htmlFor="field-type">Field type</label><FieldHelp label="Field type" text="This follows the property. Change the type on the property." /></p>
              <select id="field-type" value={shaped(selectedField).type} disabled>
                {FORM_FIELD_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
              <p className="label-row"><label htmlFor="field-label">Label</label></p>
              <input id="field-label" value={selectedField.label} onChange={(event) => patchField(selectedField.id, { label: event.target.value })} />
              {PLACEHOLDERS.has(shaped(selectedField).type) ? (
                <>
                  <p className="label-row"><label htmlFor="field-placeholder">Placeholder</label><FieldHelp label="Placeholder" text="Hint text inside the empty field." /></p>
                  <input id="field-placeholder" value={selectedField.placeholder} onChange={(event) => patchField(selectedField.id, { placeholder: event.target.value })} />
                </>
              ) : null}
              <p className="label-row"><label htmlFor="field-help">Help text</label><FieldHelp label="Help text" text="A short note printed with the field." /></p>
              <input id="field-help" value={selectedField.help} onChange={(event) => patchField(selectedField.id, { help: event.target.value })} />
              <p className="switch-row">
                <span>Required <FieldHelp label="Required" text="The visitor must answer this field before sending." /></span>
                <input type="checkbox" checked={selectedField.required} onChange={(event) => patchField(selectedField.id, { required: event.target.checked })} />
              </p>
              {CHOICES.has(shaped(selectedField).type) ? (
                <>
                  <p className="label-row field-options-label" id="field-options-label">Options <FieldHelp label="Options" text="These choices come from the property. Change them on the property." /></p>
                  <ul className="field-options">
                    {shaped(selectedField).options.map((option, index) => (
                      <li key={`${selectedField.id}-${index}`}>
                        <input aria-label={`Option ${index + 1}`} value={option} readOnly />
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <p className="actions"><button type="button" className="secondary" onClick={removeField}>Remove field</button></p>
            </Group>
          </>
        ) : selectedSection ? (
          <>
            <p className="editor-crumb">
              <button type="button" onClick={() => { setSelected(""); setSectionPanel(""); }}>Form contents</button>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Section {selectedSectionIndex + 1}</span>
            </p>
            {error ? <p className="error">{error}</p> : null}
            {notice ? <p className="error">{notice}</p> : null}
            <Group id="section-settings" title="Section" help="Large is LG and XL. Medium is MD. Small is SM and XS. One is a single column. Two puts the fields side by side.">
              <p className="label-row"><label htmlFor="section-lg">Large</label><FieldHelp label="Large" text="LG and XL. One column or two." /></p>
              <select id="section-lg" value={selectedSection.lg} onChange={(event) => setColumns(selectedSection.id, "lg", event.target.value === "2" ? 2 : 1)}>
                <option value="1">One</option>
                <option value="2">Two</option>
              </select>
              <p className="label-row"><label htmlFor="section-md">Medium</label><FieldHelp label="Medium" text="MD. One column or two." /></p>
              <select id="section-md" value={selectedSection.md} onChange={(event) => setColumns(selectedSection.id, "md", event.target.value === "2" ? 2 : 1)}>
                <option value="1">One</option>
                <option value="2">Two</option>
              </select>
              <p className="label-row"><label htmlFor="section-sm">Small</label><FieldHelp label="Small" text="SM and XS. One column or two." /></p>
              <select id="section-sm" value={selectedSection.sm} onChange={(event) => setColumns(selectedSection.id, "sm", event.target.value === "2" ? 2 : 1)}>
                <option value="1">One</option>
                <option value="2">Two</option>
              </select>
              {sections.length > 1 ? <p className="actions"><button type="button" className="secondary" onClick={() => removeSection(selectedSection.id)}>Remove section</button></p> : null}
            </Group>
          </>
        ) : (
          <>
        <p className="editor-crumb"><a href="/admin/forms">Forms</a></p>
        {error ? <p className="error">{error}</p> : null}
        {notice ? <p className="error">{notice}</p> : null}
          <div>
            <h2>Form contents</h2>
            <Group id="form-settings" title="Form" help="The title, where the visitor goes next, and the two email settings. Nothing is emailed yet.">
              <p className="label-row"><label htmlFor="title">Title</label><FieldHelp label="Title" text="The name of this form in the form list." /></p>
              <input id="title" value={title} onChange={(event) => setTitle(event.target.value)} required />
              <fieldset>
                <legend>Thank you <FieldHelp label="Thank you" text="An inline message is rich text. It replaces the form and keeps its height. The other choices send the visitor to a page or a URL." /></legend>
                <label><input type="radio" checked={thankYou === "message"} onChange={() => setThankYou("message")} /> Inline message</label>
                <label><input type="radio" checked={thankYou === "page"} onChange={() => setThankYou("page")} /> Page</label>
                <label><input type="radio" checked={thankYou === "parameter"} onChange={() => setThankYou("parameter")} /> Page with parameters</label>
                <label><input type="radio" checked={thankYou === "url"} onChange={() => setThankYou("url")} /> URL</label>
              </fieldset>
              {thankYou === "page" || thankYou === "parameter" ? (
                <>
                  <label htmlFor="page">Thank-you page</label>
                  <select id="page" value={page} onChange={(event) => setPage(event.target.value)}>
                    <option value="">Choose a page</option>
                    {pages.filter((item) => item.status !== "archived").map((item) => <option key={item.path} value={item.path}>{item.title} ({item.path}){item.status && item.status !== "published" ? ", unpublished" : ""}</option>)}
                  </select>
                </>
              ) : null}
              {thankYou === "parameter" ? (
                <>
                  <p className="label-row"><label htmlFor="parameter">URL parameter</label><FieldHelp label="URL parameter" text="Added to the page address, such as source=form." /></p>
                  <input id="parameter" value={parameter} placeholder="source=form" onChange={(event) => setParameter(event.target.value.replace(/^\?/, ""))} />
                </>
              ) : null}
              {thankYou === "url" ? (
                <>
                  <p className="label-row"><label htmlFor="thank-url">URL</label><FieldHelp label="URL" text="A full address, starting with https://." /></p>
                  <input id="thank-url" type="url" value={url} placeholder="https://" onChange={(event) => setUrl(event.target.value)} />
                </>
              ) : null}
              {thankYou === "message" ? (
                <div className="form-message-editor">
                  <p className="label-row"><span>Inline message</span></p>
                  <RichTextEditor name="successEditor" defaultValue={success} files={files} folders={folders} canDelete={canDelete} swatches={swatches} defaultFontSize={defaultFontSize} onChange={setSuccess} />
                </div>
              ) : null}
              <label htmlFor="contact-organization">Organization</label>
              <select id="contact-organization" value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>
                <option value="">This site</option>
                {choices.organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <label htmlFor="contact-owner">Owner</label>
              <select id="contact-owner" value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>
                <option value="">Leave the owner as it is</option>
                {choices.people.map((item) => <option key={item.id} value={item.id}>{item.name || item.email}</option>)}
              </select>
              <label htmlFor="contact-team">Team</label>
              <select id="contact-team" value={teamId} onChange={(event) => setTeamId(event.target.value)}>
                <option value="">Leave the team as it is</option>
                {choices.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <p className="muted">A new contact uses this organization. An empty owner or team leaves an existing contact's owner or team in place.</p>
              <p className="label-row"><label htmlFor="notify">Email your team</label><FieldHelp label="Email your team" text={mailOn ? "The address that receives the notification email. Leave the email blank to skip it." : "Who hears when someone sends this form. Nothing is emailed yet."} /></p>
              <input id="notify" type="email" value={notify} onChange={(event) => setNotify(event.target.value)} />
              {mailOn ? (
                <>
                  <label htmlFor="team-email">Notification</label>
                  <select id="team-email" value={teamEmail} onChange={(event) => setTeamEmail(event.target.value)}>
                    <option value="">Do not send</option>
                    {emails.filter((item) => item.type === "notification").map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                  <label htmlFor="visitor-email">Email the visitor</label>
                  <select id="visitor-email" value={visitorEmail} onChange={(event) => setVisitorEmail(event.target.value)}>
                    <option value="">Do not send</option>
                    {emails.filter((item) => item.type === "confirmation").map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                  <p>{!mailReady ? "Resend is on and is not ready to send. The choice is saved." : contactReady ? "A chosen email sends when someone submits this form." : "Add the address, phone, and email on Site information before an email can send. The choice is saved."}</p>
                </>
              ) : (
                <p className="switch-row">
                  <span>Email the visitor <FieldHelp label="Email the visitor" text="A confirmation for the person who filled the form. Nothing is emailed yet." /></span>
                  <input type="checkbox" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />
                </p>
              )}
            </Group>
            <Group id="form-sections" title="Sections" help="A single-column form uses one section. Add a section when part of the form should use two columns. Each section sets one or two columns for a large, medium, and small screen.">
              <p className="actions"><button type="button" onClick={addSection}>Add section</button></p>
            </Group>
            <Group id="form-add" title="Add a field" help="Choose a contact property. The field type follows that property. The field is added to the form. Click the field to edit it.">
              <p className="label-row"><label htmlFor="add-property">Property</label><FieldHelp label="Property" text="Every field uses a property. The field type and the options come from that property." /></p>
              <select id="add-property" value={addProperty} onChange={(event) => setAddProperty(event.target.value)}>
                <option value="">Choose a property</option>
                {offered().map((item) => <option key={item.id} value={item.id} disabled={usedProperties.has(item.id)}>{item.label}</option>)}
              </select>
              <p className="label-row"><label htmlFor="add-type">Field type</label><FieldHelp label="Field type" text="This follows the property. Change the type on the property." /></p>
              <select id="add-type" value={propertyFor(addProperty)?.type || ""} disabled>
                <option value="">{addProperty ? typeLabel(propertyFor(addProperty)?.type || "") : "Choose a property"}</option>
                {FORM_FIELD_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
              <p><a href={propertiesReturn(formId)} onClick={manageProperties}>Manage properties</a></p>
              <p className="actions"><button type="button" onClick={addField} disabled={!addProperty}>Add field</button></p>
            </Group>
          </div>
          </>
        )}
      </aside>
      <div className="editor-stage">
        <div className="editor-sizebar" role="group" aria-label="Preview size">
          {(["xl", "lg", "md", "sm"] as const).map((item) => (
            <button key={item} type="button" className="size-pick" aria-pressed={size === item} onClick={() => setSize(item)}>{item.toUpperCase()}</button>
          ))}
        </div>
        <div className={size === "xl" ? "editor-canvas is-full" : "editor-canvas"}>
          <div ref={(node) => {
            stageRef.current = node;
            if (!node || node.dataset.dragBound) return;
            node.dataset.dragBound = "yes";
            node.addEventListener("dragstart", (event) => dragListen.current.start(event), true);
            node.addEventListener("dragover", (event) => dragListen.current.over(event), true);
            node.addEventListener("drop", (event) => dragListen.current.drop(event), true);
            node.addEventListener("dragend", () => dragListen.current.end(), true);
          }} className={`form-stage public-frame is-${size}`} style={{ width: PREVIEW_WIDTH[size], ...vars }} onClick={clearStageSelection}>
            <style>{bootstrapCss}</style>
            <style>{fontCss}</style>
            <style>{themeCss}</style>
            <div className="form-stage-frame sw-form">
              {sections.map((section, sectionIndex) => (
                <div
                  key={section.id}
                  data-section-id={section.id}
                  className={section.id === sectionPanel ? "form-section is-editing" : "form-section"}
                >
                  <div className="form-section-tools">
                    <span
                      className="nav-menu-handle"
                      draggable
                      aria-label={`Drag section ${sectionIndex + 1}`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Grip />
                    </span>
                    <button type="button" className="form-section-open" onClick={(event) => { event.stopPropagation(); openSection(section.id); }}>Edit section</button>
                  </div>
                  <div className={sectionClass(section)}>
                    {section.fields.length ? section.fields.map((item) => (
                      <div
                        key={item.id}
                        className={item.id === selected ? "form-stage-field is-selected" : "form-stage-field"}
                        data-field-id={item.id}
                        onClick={() => openField(item.id)}
                      >
                        <span
                          className="nav-menu-handle"
                          draggable
                          aria-label={`Drag ${item.label}`}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Grip />
                        </span>
                        <div className="form-stage-body">
                          <PublicFormFields fields={[{ ...shaped(item), help: item.help || undefined, placeholder: item.placeholder || undefined, options: shaped(item).options.map((option) => option.trim()).filter(Boolean) }]} idPrefix={`stage-${item.id}`} idle rows={false} />
                        </div>
                      </div>
                    )) : <p className="form-section-empty">Drop a field here.</p>}
                  </div>
                </div>
              ))}
              <button className="btn btn-primary" type="button" disabled>Send</button>
            </div>
          </div>
        </div>
      </div>
      <div className="editor-resize" role="separator" aria-orientation="vertical" aria-label="Resize the edit panel" title="Drag to resize" aria-valuemin={360} aria-valuemax={650} aria-valuenow={sideWidth} tabIndex={0} onPointerDown={startResize} onKeyDown={(event) => {
        if (event.key === "ArrowLeft") resizeBy(sideWidth - 16);
        if (event.key === "ArrowRight") resizeBy(sideWidth + 16);
      }} />
      <p className="page-actions"><button type="submit" disabled={!dirty} onClick={() => { if (nextInput.current) nextInput.current.value = ""; }}>Save form</button></p>
      <button ref={leaveButton} type="submit" hidden disabled>Manage properties</button>
    </form>
  );
}
