/**
 * Single source of facts for the Greg's Mobile Mechanic demo.
 * `confirmed` may appear on the site. `unverified` is stored so it is not
 * guessed later, and must not be imported by copy or UI.
 *
 * Research date is 3 Dec 2026, Europe/Belgrade, unless a source has its own date.
 */

export const researchedOn = "2026-12-03";

export type Fact<T> = {
  value: T;
  source: string;
  date: string;
  url?: string;
  note?: string;
};

function fact<T>(
  value: T,
  source: string,
  date: string,
  url?: string,
  note?: string,
): Fact<T> {
  return {
    value,
    source,
    date,
    ...(url ? { url } : {}),
    ...(note ? { note } : {}),
  };
}

const yelpUrl = "https://www.yelp.com/biz/gregs-mobile-mechanic-houston-2";
const mechanicRankUrl = "https://mechanicrank.com/m/gregs-mobile-mechanic/";

export const confirmed = {
  name: fact(
    "Greg's Mobile Mechanic",
    "Yelp, MechanicRank, AutoTechIQ, BestProsInTown",
    researchedOn,
    yelpUrl,
  ),
  phone: fact(
    { display: "(713) 321-8218", tel: "+17133218218" },
    "Yelp, MechanicRank, AutoTechIQ, BestProsInTown",
    researchedOn,
    yelpUrl,
    "The same number is listed on Yelp, MechanicRank, AutoTechIQ, and BestProsInTown.",
  ),
  email: fact(
    null,
    "Yelp, MechanicRank, AutoTechIQ, BestProsInTown",
    researchedOn,
    yelpUrl,
    "No email was in the confirmed sources. Do not invent one, and do not add a mailto fallback.",
  ),
  address: fact(
    {
      street: "1703 Stonecrest Dr",
      city: "Houston",
      region: "TX",
      postalCode: "77018",
      listingNeighborhood: "Oak Forest / Garden Oaks",
    },
    "Yelp",
    researchedOn,
    yelpUrl,
    "Oak Forest / Garden Oaks is the Yelp listing neighborhood, not a limit on where the shop travels.",
  ),
  hours: fact(
    { days: "Monday–Sunday", opens: "6:00 AM", closes: "8:00 PM" },
    "Yelp, AutoTechIQ, MechanicRank, BestProsInTown",
    researchedOn,
    yelpUrl,
    "Directory-confirmed. PlacesSearch did not return this listing on 3 Dec 2026, so these hours are not from a live Maps card that day. If they later disagree with the live Google card, the live card wins.",
  ),
  ratingLabel: fact(
    "4.9 on Google",
    "MechanicRank",
    "2026-09-06",
    mechanicRankUrl,
    "MechanicRank said it checked this on 2026-09-06. Print the label only. Do not print a review count.",
  ),
  owner: fact(
    {
      quote:
        "I'm Greg with Greg's mobile mechanic. I provide Mobile Mechanic. I have 40 plus years experience, an AAS in automotive technology, and also an ASE Master certification.",
      experience: "40+ years of experience",
      degree: "AAS in automotive technology",
      certification: "ASE Master",
    },
    "Claimed Yelp profile, page updated September 2026",
    "2026-09",
    yelpUrl,
  ),
  services: fact(
    [
      "brake replacement/repair",
      "car battery replacement",
      "alternator replacement",
      "starter replacement",
      "mobile mechanic service",
      "oil changes",
      "auto engine repair",
      "auto HVAC repair",
      "auto light repair",
      "pre-purchase inspection",
    ] as const,
    "MechanicRank and Yelp",
    researchedOn,
    mechanicRankUrl,
    "Oil changes are listed in MechanicRank “good to know”. Pre-purchase inspection is a recurring Google-review topic on MechanicRank and a Yelp review highlight.",
  ),
  serviceArea: fact(
    "Serves the Houston, TX area",
    "MechanicRank",
    researchedOn,
    mechanicRankUrl,
    "No mileage radius is confirmed. Do not name suburbs other than the listing neighborhood.",
  ),
  payments: fact(
    ["credit cards", "debit cards"],
    "MechanicRank",
    researchedOn,
    mechanicRankUrl,
  ),
  reviews: [
    fact(
      {
        attribution: "Wedeh G.",
        origin: "Google review, via MechanicRank",
        quote:
          "Never been so pleased with an honest communication and good work done. On time delivery and excellent service!",
      },
      "MechanicRank",
      "2026-08-22",
      mechanicRankUrl,
    ),
    fact(
      {
        attribution: "T C.",
        origin: "Google review, via MechanicRank",
        quote:
          "Houston and Greg came out to replace wheel studs on my wife's car, the job was done so fast and efficient I couldn't believe it. Excellent work and outstanding customer service!",
      },
      "MechanicRank",
      "2026-08-20",
      mechanicRankUrl,
      "The source truncates after “I would definitely…”. Only the complete sentences are stored.",
    ),
    fact(
      {
        attribution: "Comedian S.",
        origin: "Google review, via MechanicRank",
        quote:
          "Great service!!!!! They came on time and finished the job quickly. My car is running like a champ. I will never use any other mechanics.",
      },
      "MechanicRank",
      "2026-08-20",
      mechanicRankUrl,
    ),
  ],
} as const;

/** Not confirmed for display. Do not import this from site copy or components. */
export const unverified = {
  liveGoogleRatingAndCount: fact(
    null,
    "PlacesSearch",
    researchedOn,
    undefined,
    "[VERIFICAR] PlacesSearch did not return this listing on 3 Dec 2026. Re-read the live Google card before changing the rating label or adding a count.",
  ),
  mechanicRankReviewCount: fact(
    { rating: 4.9, count: 853 },
    "MechanicRank",
    "2026-09-06",
    mechanicRankUrl,
    "[VERIFICAR] Do not print this count. It was not re-read from a live Maps card on 2026-12-03.",
  ),
  twuproRating: fact(
    { rating: 4.8, count: 867 },
    "twupro",
    researchedOn,
    undefined,
    "[VERIFICAR] A second published rating and count. Do not show it.",
  ),
  directoryWriteupClaims: fact(
    [
      "EPA certification",
      "manufacturer certifications",
      "over 30 years",
      "after-hours surcharge",
    ],
    "BestProsInTown",
    researchedOn,
    undefined,
    "[VERIFICAR] Directory write-up, not the owner's own words. Do not show.",
  ),
} as const;
