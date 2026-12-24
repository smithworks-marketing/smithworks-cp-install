export function RichTextView({ html }: { html: string }) {
  return (
    <section className="sw-module sw-rich-text">
      <div className="container" dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
}
