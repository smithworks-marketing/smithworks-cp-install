function imageSrc(value: string) {
  if (/^[A-Za-z0-9_-]{8,}$/.test(value)) return `/files/${value}`;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return "";
}

function linkHref(value: string) {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (/^https?:\/\//.test(value)) return value;
  return "";
}

export function CardView({ card }: { card: { image: string; heading: string; text: string; link: string } }) {
  const src = imageSrc(card.image);
  const href = linkHref(card.link);
  return (
    <article className="sw-card">
      {src ? <img alt={card.heading || ""} className="img-fluid mb-3" src={src} /> : null}
      {card.heading ? <h3>{card.heading}</h3> : null}
      {card.text ? <p>{card.text}</p> : null}
      {href ? <a className="btn btn-primary" href={href}>Open</a> : null}
    </article>
  );
}

export function CardsView({
  arrangement,
  column,
  cards,
}: {
  arrangement: string;
  column: string;
  cards: Array<{ image: string; heading: string; text: string; link: string }>;
}) {
  return (
    <section className="sw-module sw-cards">
      <div className="container">
        {arrangement === "slider" ? (
          <div className="sw-cards-slider">
            {cards.map((card, index) => <CardView card={card} key={index} />)}
          </div>
        ) : (
          <div className="row g-4">
            {cards.map((card, index) => (
              <div className={column} key={index}><CardView card={card} /></div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
