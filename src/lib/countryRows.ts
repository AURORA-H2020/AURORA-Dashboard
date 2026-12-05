import { countriesMapping } from "@/lib/constants/common-constants";
import { CountryRow, MetaData } from "@/models/dashboard-data";

/**
 * Countries with fewer app users than this (in the selected snapshot) are
 * grouped as "Smaller countries" in the charts while all countries are shown.
 * This only reduces clutter: picking a country in the filter shows its own
 * values.
 */
export const SMALL_COUNTRY_THRESHOLD = 10;

/** Row key of the "Smaller countries" group. */
export const SMALLER_COUNTRIES_KEY = "smallerCountries";

/** Neutral colour for the "Smaller countries" group. */
export const SMALLER_COUNTRIES_COLOR = "#cbd5e1"; // slate-300

const FALLBACK_COLOR = "#94a3b8"; // slate-400

/** Returns a country's chart colour. */
export function getCountryColor(countryID: string): string {
  return (
    countriesMapping.find((e) => e.ID === countryID)?.color ?? FALLBACK_COLOR
  );
}

/** Returns the IDs of the countries below the small-country threshold. */
export function getSmallCountryIDs(metaData: MetaData): string[] {
  return metaData
    .filter((country) => country.userCount < SMALL_COUNTRY_THRESHOLD)
    .map((country) => country.countryID);
}

/**
 * Builds the rows of the per-country charts. With `groupSmall`, countries
 * below the threshold are combined into one "Smaller countries" row (only if
 * there are at least two of them; a single one is shown by name). The group
 * row comes last.
 */
export function getCountryRows(
  metaData: MetaData,
  groupSmall: boolean,
): CountryRow[] {
  const small = groupSmall ? getSmallCountryIDs(metaData) : [];
  const grouped = small.length >= 2 ? small : [];

  const rows: CountryRow[] = metaData
    .filter((country) => !grouped.includes(country.countryID))
    .map((country) => ({
      key: country.countryID,
      countryIDs: [country.countryID],
      isGroup: false,
    }));

  if (grouped.length > 0) {
    rows.push({
      key: SMALLER_COUNTRIES_KEY,
      countryIDs: grouped,
      isGroup: true,
    });
  }

  return rows;
}

/**
 * Sorts rows by value, largest first, keeping the "Smaller countries" group
 * at the end.
 */
export function sortRowsByValue<T extends { isGroup: boolean; value: number }>(
  rows: T[],
): T[] {
  return [...rows].sort((a, b) => {
    if (a.isGroup !== b.isGroup) return a.isGroup ? 1 : -1;
    return b.value - a.value;
  });
}
