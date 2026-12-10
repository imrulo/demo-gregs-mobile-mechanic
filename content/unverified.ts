import { fact, mechanicRankUrl, researchedOn } from "./facts.ts";

/** Not confirmed for display. Do not import this from site copy, components, or the chat worker. */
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
