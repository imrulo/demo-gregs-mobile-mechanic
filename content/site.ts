import { confirmed } from "./facts";

const phone = confirmed.phone.value;
const hours = confirmed.hours.value;
const owner = confirmed.owner.value;

export const site = {
  name: confirmed.name.value,
  title: "Greg's Mobile Mechanic | Mobile Auto Repair in Houston",
  description: `ASE Master mobile mechanic in Houston. Brakes, batteries, starters, and more — at your home or work. Call ${phone.display}.`,
  headline: "The shop comes to you.",
  heroSub: `${owner.certification} technician with ${owner.experience}. An ${owner.degree}. Open ${hours.days}, ${hours.opens}–${hours.closes}. Call ${phone.display}.`,
  phone,
  hours,
  address: confirmed.address.value,
  serviceArea: confirmed.serviceArea.value,
  ratingLabel: confirmed.ratingLabel.value,
  owner: {
    experience: owner.experience,
    degree: owner.degree,
    certification: owner.certification,
    sourceUrl: confirmed.owner.url,
  },
  services: confirmed.services.value,
  payments: confirmed.payments.value,
  reviews: confirmed.reviews.map((review) => ({
    attribution: review.value.attribution,
    origin: review.value.origin,
    quote: review.value.quote,
    date: review.date,
    url: review.url,
  })),
} as const;

export const quoteForm = {
  fields: [
    { name: "name", label: "Name", required: true },
    { name: "phone", label: "Phone", required: true },
    {
      name: "vehicle",
      label: "Vehicle year, make, and model",
      required: true,
    },
    { name: "problem", label: "What is wrong", required: true },
    { name: "when", label: "Preferred day or time", required: true },
    {
      name: "place",
      label: "ZIP or neighborhood (optional)",
      required: false,
    },
  ],
  success: `This is a demo preview, so this message is not delivered. Call ${phone.display}.`,
} as const;
