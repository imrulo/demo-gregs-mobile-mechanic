import { Brand } from "./brand";
import { CallLink } from "./call-link";

export function Header() {
  return (
    <header className="site-header">
      <div className="wrap header-bar">
        <Brand />
        <nav className="header-nav" aria-label="On this page">
          <a href="#reviews">Reviews</a>
          <a href="#services">Services</a>
          <a href="#visit">How it works</a>
          <a href="#quote">Request a quote</a>
        </nav>
        <CallLink variant="header" />
      </div>
    </header>
  );
}
