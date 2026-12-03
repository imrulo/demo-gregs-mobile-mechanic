import { site } from "@/content/site";

const steps = [
  {
    title: "Call",
    body: `Call ${site.phone.display} and say what the vehicle is doing.`,
  },
  {
    title: "The shop comes to you",
    body: `${site.serviceArea}, at your home or work.`,
  },
  {
    title: "Posted hours",
    body: `${site.hours.days}, ${site.hours.opens}–${site.hours.closes}.`,
  },
] as const;

export function HowItWorks() {
  return (
    <section className="band" aria-labelledby="how-heading">
      <div className="wrap">
        <h2 id="how-heading" className="section-title">
          How it works
        </h2>
        <ol className="steps">
          {steps.map((step, index) => (
            <li key={step.title}>
              <p className="step-index">{index + 1}</p>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-body">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
