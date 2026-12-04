import { site } from "@/content/site";
import { Brand } from "./brand";

export function Footer() {
  const { address, hours, phone } = site;

  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <Brand />
        <address>
          {address.street}, {address.city}, {address.region} {address.postalCode}
          <span>{address.listingNeighborhood}</span>
        </address>
        <p>{hours.days}<span>{hours.opens} – {hours.closes}</span></p>
        <a className="footer-call" href={`tel:${phone.tel}`}>Call {phone.display}</a>
        <p className="footer-fineprint">
          Demo preview. Form details stay on this page. Illustrative photography: Pexels and Wikimedia Commons. <a href="/photos/credits.txt">Photo credits</a>.
        </p>
      </div>
    </footer>
  );
}
