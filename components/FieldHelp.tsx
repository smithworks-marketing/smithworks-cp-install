export function FieldHelp({ label, text }: { label: string; text: string }) {
  return (
    <span className="file-help">
      <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
      <span className="file-help-tip" role="tooltip">{text}</span>
    </span>
  );
}
