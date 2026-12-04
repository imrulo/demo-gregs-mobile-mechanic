import { site } from "@/content/site";
import Image from "next/image";
import { CallLink } from "./call-link";

export function Hero() {
  const { hours, address } = site;

  return (
    <section className="hero" aria-labelledby="hero-heading">
      <picture className="hero-visual">
        <source media="(max-width: 640px)" srcSet="/photos/hero-640.webp" />
        <source media="(max-width: 1280px)" srcSet="/photos/hero-1280.webp" />
        <Image src="/photos/hero-1920.webp" alt="" width={1920} height={1080} fetchPriority="high" loading="eager" />
      </picture>
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="eyebrow hero-label">{site.heroLabel}</p>
          <h1 id="hero-heading" className="hero-title">
            {site.headline.replace(/\.$/, "")}
            {site.headline.endsWith(".") && <span className="end-stop">.</span>}
          </h1>
          <p className="lede">{site.heroSub}</p>
          <div className="actions">
            <CallLink />
            <a className="text-link" href="#quote">
              Request a quote <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
        <dl className="ticket" aria-label="Hours and service area">
          <div>
            <dt>Service area</dt>
            <dd>{address.city}, {address.region}</dd>
          </div>
          <div>
            <dt>{hours.days}</dt>
            <dd>{hours.opens} – {hours.closes}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
