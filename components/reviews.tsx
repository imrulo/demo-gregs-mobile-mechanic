import { site } from "@/content/site";
import styles from "./work-sections.module.css";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function Review({ review }: { review: (typeof site.reviews)[number] }) {
  return (
    <figure className={styles.review}>
      <blockquote>
        <p>“{review.quote}”</p>
      </blockquote>
      <figcaption className={styles.attribution}>
        <span className={styles.reviewer}>{review.name}</span>
        <time className={styles.source} dateTime={review.date}>{dateFormat.format(new Date(review.date))}</time>
      </figcaption>
    </figure>
  );
}

export function Reviews() {
  const [lead, ...others] = site.reviews;

  return (
    <section id="reviews" className={`${styles.section} ${styles.proof}`} aria-labelledby="reviews-heading">
      <div className="wrap">
        <p className={`eyebrow ${styles.sectionLabel}`}>01 / Customer notes</p>
        <div className={styles.proofLead}>
          <h2 id="reviews-heading" className="section-title">Customer notes</h2>
          {lead && <Review review={lead} />}
        </div>
        <ul className={styles.moreReviews} role="list">
          {others.map((review) => (
            <li key={review.name}>
              <Review review={review} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
