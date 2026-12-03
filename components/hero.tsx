import { site } from "@/content/site";

export function Hero() {
  const { phone, hours, address, serviceArea, owner } = site;

  return (
    <section className="hero" aria-labelledby="hero-heading">
      <div className="wrap hero-grid">
        <div>
          <p className="kicker">Mobile auto repair in Houston</p>
          <h1 id="hero-heading" className="hero-title">
            {site.headline}
          </h1>
          <p className="lede">
            {owner.certification} technician with {owner.experience} and an{" "}
            {owner.degree}.
          </p>
          <div className="actions">
            <a className="button button-call" href={`tel:${phone.tel}`}>
              Call {phone.display}
            </a>
            <button className="button button-quiet" type="button">
              Request a quote
            </button>
          </div>
        </div>
        <aside className="ticket" aria-label="Hours and service area">
          <p className="ticket-label">Hours</p>
          <p className="ticket-value">{hours.days}</p>
          <p className="ticket-value">
            {hours.opens}–{hours.closes}
          </p>
          <p className="ticket-label">Service area</p>
          <p className="ticket-value">{serviceArea}</p>
          <p className="ticket-note">
            Listing neighborhood: {address.listingNeighborhood}
          </p>
        </aside>
      </div>
    </section>
  );
}
