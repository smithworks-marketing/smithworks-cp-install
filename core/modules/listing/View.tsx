export function ListingView({
  display,
  items,
}: {
  display: string;
  items: Array<{ href: string; title: string }>;
}) {
  return (
    <section className="sw-module sw-listing">
      <div className="container">
        {display === "cards" ? (
          <div className="row g-4">
            {items.map((item) => (
              <div className="col-md-4" key={`${item.href}-${item.title}`}>
                <article className="sw-card">
                  <h3>{item.href ? <a href={item.href}>{item.title}</a> : item.title}</h3>
                </article>
              </div>
            ))}
          </div>
        ) : (
          <ul>
            {items.map((item) => (
              <li key={`${item.href}-${item.title}`}>{item.href ? <a href={item.href}>{item.title}</a> : item.title}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
