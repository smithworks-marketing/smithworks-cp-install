export function Help({ on, text }: { on: boolean; text: string }) {
  if (!on) return null;
  return (
    <span className="help-icon" tabIndex={0}>
      <span className="sr">Help</span>
      ?
      <span className="help-tip" role="tooltip">{text}</span>
    </span>
  );
}
