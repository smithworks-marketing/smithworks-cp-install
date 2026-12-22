import Link from "next/link";

export type HeaderMenuItem = { id: string; href: string; title: string };

export function HeaderModule({
  logo,
  logoText,
  menu,
  signedIn,
}: {
  logo: string;
  logoText: string;
  menu: HeaderMenuItem[];
  signedIn: boolean;
}) {
  const label = logoText || "Smithworks CP";
  return (
    <header className="sw-module sw-header">
      <div className="container d-flex justify-content-between align-items-center py-3">
        <Link className="fw-bold text-decoration-none" href="/">
          {logo ? <img src={logo} alt={label} height={48} style={{ display: "block", height: 48, width: "auto" }} /> : label}
        </Link>
        <nav aria-label="Public">
          <ul className="nav">
            {menu.map((item) => (
              <li className="nav-item" key={item.id}><Link className="nav-link" href={item.href}>{item.title}</Link></li>
            ))}
            <li className="nav-item">{signedIn ? <Link className="nav-link" href="/dashboard">Dashboard</Link> : <a className="btn btn-primary" href="/login">Sign in</a>}</li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
