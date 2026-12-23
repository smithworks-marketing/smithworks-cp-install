export type PublicFormField = {
  name: string;
  label: string;
  type: string;
  help?: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
  property?: string;
};

export type PublicFormSection = {
  id: string;
  lg: 1 | 2;
  md: 1 | 2;
  sm: 1 | 2;
  fields: PublicFormField[];
};

const TEXT_TYPES = new Set(["text", "email", "tel", "url", "number", "date", "file", "password"]);

export const themeFormFields: PublicFormField[] = [
  { name: "text", label: "Text", type: "text", placeholder: "Placeholder", help: "Help text", required: false },
  { name: "email", label: "Email", type: "email", placeholder: "name@example.com", required: false },
  { name: "phone", label: "Phone", type: "tel", required: false },
  { name: "message", label: "Text area", type: "textarea", placeholder: "Message", required: false },
  { name: "number", label: "Number", type: "number", required: false },
  { name: "date", label: "Date", type: "date", required: false },
  { name: "choice", label: "Drop list", type: "select", options: ["First", "Second", "Third"], required: false },
  { name: "radio", label: "Radio", type: "radio", options: ["Option A", "Option B"], required: false },
  { name: "checks", label: "Checkbox", type: "checkbox", options: ["First choice", "Second choice"], required: false },
  { name: "file", label: "File", type: "file", required: false },
];

function publicField(field: Record<string, unknown>): PublicFormField | null {
  const name = String(field.name || "").trim();
  if (!name) return null;
  const options = Array.isArray(field.options) ? field.options.map((item) => String(item)).filter(Boolean) : undefined;
  return {
    name,
    label: String(field.label || name),
    type: String(field.type || "text"),
    help: field.help ? String(field.help) : undefined,
    placeholder: field.placeholder ? String(field.placeholder) : undefined,
    required: field.required !== false,
    options,
    property: typeof field.property === "string" ? field.property : "",
  };
}

function columnCount(value: unknown): 1 | 2 {
  return Number(value) === 2 ? 2 : 1;
}

export function publicFormSections(raw: string): PublicFormSection[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    const source = Array.isArray(parsed)
      ? [{ id: "section-1", lg: 1, md: 1, sm: 1, fields: parsed }]
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { sections?: unknown }).sections)
        ? (parsed as { sections: Array<Record<string, unknown>> }).sections
        : [];
    return source.flatMap((section, index) => {
      if (!section || typeof section !== "object") return [];
      const record = section as Record<string, unknown>;
      const rows = Array.isArray(record.fields) ? record.fields : [];
      const fields = rows.flatMap((field) => {
        if (!field || typeof field !== "object") return [];
        const item = publicField(field as Record<string, unknown>);
        return item ? [item] : [];
      });
      if (!fields.length) return [];
      return [{
        id: String(record.id || `section-${index + 1}`),
        lg: columnCount(record.lg),
        md: columnCount(record.md),
        sm: columnCount(record.sm),
        fields,
      }];
    });
  } catch {
    return [];
  }
}

export function publicFormFields(raw: string): PublicFormField[] {
  return publicFormSections(raw).flatMap((section) => section.fields);
}

function Help({ id, text }: { id?: string; text?: string }) {
  if (!id || !text) return null;
  return <div className="form-text" id={id}>{text}</div>;
}

function PublicField({ field, idPrefix, idle }: { field: PublicFormField; idPrefix: string; idle: boolean }) {
  const id = `${idPrefix}-${field.name}`;
  const helpId = field.help ? `${id}-help` : undefined;
  const described = helpId ? { "aria-describedby": helpId } : {};
  if (field.type === "radio" || field.type === "checkbox") {
    return (
      <fieldset key={field.name}>
        <legend className="form-label" id={`${id}-label`}>{field.label}</legend>
        {(field.options || []).map((option, index) => {
          const optionId = `${id}-${index}`;
          return (
            <div className="form-check" key={optionId}>
              <input className="form-check-input" id={optionId} name={field.name} type={field.type} value={option} required={field.required && index === 0} disabled={idle} {...described} />
              <label className="form-check-label" htmlFor={optionId}>{option}</label>
            </div>
          );
        })}
        <Help id={helpId} text={field.help} />
      </fieldset>
    );
  }
  return (
    <div key={field.name}>
      <label className="form-label" htmlFor={id}>{field.label}</label>
      {field.type === "textarea" ? (
        <textarea className="form-control" id={id} name={field.name} placeholder={field.placeholder} required={field.required} disabled={idle} {...described} />
      ) : field.type === "select" ? (
        <select className="form-select" id={id} name={field.name} defaultValue="" required={field.required} disabled={idle} {...described}>
          <option value="">Choose</option>
          {(field.options || []).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input className="form-control" id={id} name={field.name} placeholder={field.placeholder} required={field.required} disabled={idle} type={TEXT_TYPES.has(field.type) ? field.type : "text"} {...described} />
      )}
      <Help id={helpId} text={field.help} />
    </div>
  );
}

export function PublicFormFields({ fields, idPrefix = "field", idle = false, rows = true }: { fields: PublicFormField[]; idPrefix?: string; idle?: boolean; rows?: boolean }) {
  const items = fields.map((field) => <PublicField field={field} idPrefix={idPrefix} idle={idle} key={field.name} />);
  if (!rows) return <>{items}</>;
  return <div className="sw-form-section">{items}</div>;
}
