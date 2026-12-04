import { confirmed } from "./facts";

const phone = confirmed.phone.value;
const hours = confirmed.hours.value;
const owner = confirmed.owner.value;
const address = confirmed.address.value;
const name = confirmed.name.value;
const [wordmark, ...trade] = name.split(" ");

export const site = {
  name,
  brand: { wordmark, trade: trade.join(" ") },
  title: "Greg's Mobile Mechanic | Mobile Auto Repair in Houston",
  description: `ASE Master mobile mechanic in Houston. Brakes, batteries, starters, and more — at your home or work. Call ${phone.display}.`,
  headline: "The shop comes to you.",
  heroLabel: `Mobile auto repair  /  ${address.city}, ${address.region}`,
  heroSub: `An ${owner.certification} technician with ${owner.experience}, at your home or work.`,
  phone,
  hours,
  address,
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
  heading: "Tell Greg about your car.",
  intro: "Preview a quote request here. Your note stays on this page; call Greg to discuss the job.",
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
