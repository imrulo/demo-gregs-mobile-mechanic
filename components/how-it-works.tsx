import Image from "next/image";
import { site } from "@/content/site";
import styles from "./work-sections.module.css";

const steps = [
  {
    photo: "call",
    title: "Call Greg.",
    body: (
      <>
        Call <a href={`tel:${site.phone.tel}`}>{site.phone.display}</a> with your
        vehicle’s year, make and model. Tell Greg what you’re noticing.
      </>
    ),
  },
  {
    photo: "arrival",
    title: "Meet on site.",
    body: `Planning a visit in the ${site.address.city} area? Confirm availability and let Greg know where the vehicle is parked.`,
  },
  {
    photo: "repair",
    title: "Repair on site.",
    body: "Talk through what your vehicle needs and which repairs can be carried out where it’s parked.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="visit" className={`${styles.section} ${styles.visit}`} aria-labelledby="visit-heading">
      <div className="wrap">
        <p className={`eyebrow ${styles.sectionLabel}`}>03 / The visit</p>
        <header className={styles.sectionHead}>
          <h2 id="visit-heading" className="section-title">How it works.</h2>
          <dl className={styles.fact}>
            <dt>Posted hours</dt>
            <dd>{site.hours.days}, {site.hours.opens}–{site.hours.closes}</dd>
          </dl>
        </header>
        <ol className={styles.steps} role="list">
          {steps.map((step, index) => (
            <li key={step.photo}>
              <div className={styles.photo}>
                <Image
                  src={`/photos/${step.photo}.webp`}
                  alt=""
                  width={720}
                  height={480}
                  loading="lazy"
                />
                <span aria-hidden="true" className={styles.plate}>
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepBody}>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
