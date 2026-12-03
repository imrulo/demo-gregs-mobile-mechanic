import { site } from "@/content/site";

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatDate(iso: string) {
  const [year, month, day] = iso.split("-");
  const monthIndex = Number(month) - 1;
  if (!year || !day || monthIndex < 0 || monthIndex > 11) {
    return iso;
  }
  return `${months[monthIndex]} ${Number(day)}, ${year}`;
}

export function Reviews() {
  return (
    <section className="reviews" aria-labelledby="reviews-heading">
      <div className="wrap">
        <h2 id="reviews-heading" className="reviews-heading">
          Reviews
        </h2>
        <p className="rating">{site.ratingLabel}</p>
        <ul className="review-list">
          {site.reviews.map((review) => (
            <li key={review.attribution}>
              <figure className="review">
                <blockquote>
                  <p>{review.quote}</p>
                </blockquote>
                <figcaption>
                  <span className="who">{review.attribution}</span>
                  <span className="meta">
                    Google review
                    {" · "}
                    <a href={review.url}>MechanicRank</a>
                    {" · "}
                    <time dateTime={review.date}>{formatDate(review.date)}</time>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
