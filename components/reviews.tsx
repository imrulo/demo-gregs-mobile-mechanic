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
      <blockquote cite={review.url}>
        <p>“{review.quote}”</p>
      </blockquote>
      <figcaption className={styles.attribution}>
        <span className={styles.reviewer}>{review.attribution}</span>
        <span className={styles.source}>
          <a href={review.url}>{review.origin}</a>
          <span aria-hidden="true"> · </span>
          <time dateTime={review.date}>{dateFormat.format(new Date(review.date))}</time>
        </span>
      </figcaption>
    </figure>
  );
}

export function Reviews() {
  const [lead, ...others] = site.reviews;
  const [score, ...platform] = site.ratingLabel.split(" ");

  return (
    <section id="reviews" className={`${styles.section} ${styles.proof}`} aria-labelledby="reviews-heading">
      <div className="wrap">
        <h2 id="reviews-heading" className={`eyebrow ${styles.sectionLabel}`}>01 / Customer notes</h2>
        <div className={styles.proofLead}>
          <p className={styles.rating}>
            <span className={styles.score}>{score}</span>{" "}
            <span className={styles.platform}>{platform.join(" ")}</span>
          </p>
          {lead && <Review review={lead} />}
        </div>
        <ul className={styles.moreReviews} role="list">
          {others.map((review) => (
            <li key={review.attribution}>
              <Review review={review} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
