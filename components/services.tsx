import Image from "next/image";
import { site } from "@/content/site";
import styles from "./work-sections.module.css";

const servicePhotos = {
  "brake replacement/repair": "brakes",
  "car battery replacement": "battery",
  "alternator replacement": "alternator",
  "starter replacement": "starter",
  "mobile mechanic service": "mobile",
  "oil changes": "oil",
  "auto engine repair": "engine",
  "auto HVAC repair": "hvac",
  "auto light repair": "lights",
  "pre-purchase inspection": "inspection",
} satisfies Record<(typeof site.services)[number], string>;

export function Services() {
  return (
    <section id="services" className={styles.section} aria-labelledby="services-heading">
      <div className="wrap">
        <p className={`eyebrow ${styles.sectionLabel}`}>02 / Service index</p>
        <header className={styles.sectionHead}>
          <h2 id="services-heading" className="section-title">Repairs &amp; maintenance.</h2>
          <dl className={styles.fact}>
            <dt>Payments accepted</dt>
            <dd>{site.payments.join(" and ")}</dd>
          </dl>
        </header>
        <ul className={styles.serviceIndex} role="list">
          {site.services.map((service, index) => {
            const photo = servicePhotos[service];
            const featured = index < 2;
            return (
              <li key={service} className={featured ? styles.feature : styles.entry}>
                <div className={styles.photo}>
                  <Image src={`/photos/${photo}.webp`} alt="" width={720} height={480} loading="lazy" />
                </div>
                <span className={styles.number} aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className={styles.serviceTitle}>
                  {service.charAt(0).toUpperCase() + service.slice(1)}
                </h3>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
