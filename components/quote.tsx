import { quoteForm, site } from "@/content/site";
import { QuoteForm } from "@/components/quote-form";
import { CallLink } from "./call-link";

export function Quote() {
  return (
    <section className="contact" id="quote" aria-labelledby="quote-heading">
      <div className="wrap quote-grid">
        <div className="contact-intro">
          <p className="eyebrow">04 / Contact</p>
          <h2 id="quote-heading" className="section-title">
            {quoteForm.heading}
          </h2>
          <p className="contact-detail">For a quote, call with your vehicle details.</p>
          <CallLink variant="display" />
          <p className="contact-hours">{site.hours.days} · {site.hours.opens} – {site.hours.closes}</p>
          <p className="contact-credentials">{site.owner.certification} technician<br />{site.owner.degree}</p>
        </div>
        <div className="form-sheet">
          <h3>Request a quote</h3>
          <p>{quoteForm.intro}</p>
          <noscript>Call {site.phone.display} for a quote. The preview form requires JavaScript.</noscript>
          <QuoteForm />
        </div>
      </div>
    </section>
  );
}
