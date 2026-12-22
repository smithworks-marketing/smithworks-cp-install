import { HEADING_ALIGNS, type HeadingAlign } from "@/lib/hero";

export function TextAlignRow({ id, value, onChange, name, help }: {
  id: string;
  value: HeadingAlign;
  onChange: (value: HeadingAlign) => void;
  name?: string;
  help: string;
}) {
  return (
    <div className="content-style">
      <label htmlFor={id}>
        Text alignment
        <span className="file-help">
          <button type="button" className="file-help-button" aria-label="Text alignment help">?</button>
          <span className="file-help-tip" role="tooltip">{help}</span>
        </span>
      </label>
      <select id={id} name={name} value={value} onChange={(event) => onChange(event.target.value as HeadingAlign)}>
        {HEADING_ALIGNS.map((align) => <option key={align} value={align}>{align === "auto" ? "Auto" : align[0].toUpperCase() + align.slice(1)}</option>)}
      </select>
    </div>
  );
}
