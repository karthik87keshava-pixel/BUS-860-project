// Site-wide facts shown in the footer and on "How we calculate". Update the dates after each data refresh.
export const SITE_NAME = "Fairdrive";
export const TAGLINE = "The fair cost of every kilometre.";
export const DATA_DATES = {
  vehicles: "November 9, 2026 (NRCan, with US EPA ratings for models NRCan has not rated yet)",
  defaults: "October 28, 2026",
};

/**
 * The year purchases happen in. It decides which model years are still sold new, how old a used car is, and the
 * federal EV rebate amount (which drops on January 1, 2027). Read from the calendar, so the site does not go stale
 * at New Year; before, 2026 was typed into the code in three places.
 */
export const currentYear = () => new Date().getFullYear();
