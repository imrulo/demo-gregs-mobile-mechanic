import { site } from "@/content/site";

function label(service: string) {
  return service.charAt(0).toUpperCase() + service.slice(1);
}

export function Services() {
  const payments = site.payments.map(label).join(" and ");

  return (
    <section className="band band-plain" aria-labelledby="services-heading">
      <div className="wrap">
        <h2 id="services-heading" className="section-title">
          Services
        </h2>
        <ul className="service-list">
          {site.services.map((service) => (
            <li key={service}>{label(service)}</li>
          ))}
        </ul>
        <p className="payments">Payments: {payments}.</p>
      </div>
    </section>
  );
}
