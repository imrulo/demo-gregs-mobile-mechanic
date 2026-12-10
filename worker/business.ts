import { confirmed } from "../content/facts.ts";

/** Facts the assistant is allowed to say. `unverified` is not imported. */
export const business = {
  name: confirmed.name.value,
  phone: confirmed.phone.value.display,
  city: confirmed.address.value.city,
  days: confirmed.hours.value.days,
  opens: confirmed.hours.value.opens,
  closes: confirmed.hours.value.closes,
  certification: confirmed.owner.value.certification,
  experience: confirmed.owner.value.experience,
  payments: confirmed.payments.value,
  services: confirmed.services.value,
} as const;
