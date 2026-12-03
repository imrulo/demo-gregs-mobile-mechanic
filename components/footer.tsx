import { site } from "@/content/site";

export function Footer() {
  const { address, hours, phone } = site;

  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div>
          <p className="footer-name">{site.name}</p>
          <address>
            {address.street}
            <br />
            {address.city}, {address.region} {address.postalCode}
          </address>
          <p className="footer-note">{address.listingNeighborhood}</p>
        </div>
        <div>
          <p className="footer-note">
            {hours.days}, {hours.opens}–{hours.closes}
          </p>
          <a className="footer-call" href={`tel:${phone.tel}`}>
            Call {phone.display}
          </a>
        </div>
        <div>
          <p className="demo-note">Demo preview.</p>
          <p className="footer-note">
            This demo does not send the form to a server.
          </p>
        </div>
      </div>
    </footer>
  );
}
