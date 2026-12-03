import { site } from "@/content/site";

export function Header() {
  return (
    <header className="site-header">
      <div className="wrap header-bar">
        <p className="brand">{site.name}</p>
        <a className="header-call" href={`tel:${site.phone.tel}`}>
          Call {site.phone.display}
        </a>
      </div>
    </header>
  );
}
