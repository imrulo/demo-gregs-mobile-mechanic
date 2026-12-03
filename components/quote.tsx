import { site } from "@/content/site";
import { QuoteForm } from "@/components/quote-form";

export function Quote() {
  return (
    <section className="band band-plain" id="quote" aria-labelledby="quote-heading">
      <div className="wrap quote-grid">
        <div>
          <h2 id="quote-heading" className="section-title">
            Request a quote
          </h2>
          <p className="lede quote-lede">
            Call {site.phone.display}, or write the job here. This preview does not
            send the note.
          </p>
          <QuoteForm />
        </div>
      </div>
    </section>
  );
}
