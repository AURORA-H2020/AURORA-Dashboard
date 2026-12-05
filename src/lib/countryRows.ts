import { countriesMapping } from "@/lib/constants/common-constants";
import { CountryRow, MetaData } from "@/models/dashboard-data";

/**
 * Countries with fewer app users than this (in the selected snapshot) are
 * grouped as "Remaining countries" in the charts while all countries are shown.
 * This only reduces clutter: picking a country in the filter shows its own
 * values.
 */
export const SMALL_COUNTRY_THRESHOLD = 10;

/** Row key of the "Remaining countries (N)" group. */
export const REMAINING_COUNTRIES_KEY = "remainingCountries";

/** Neutral colour for the "Remaining countries" group. */
export const REMAINING_COUNTRIES_COLOR = "#cbd5e1"; // slate-300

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
 * below the threshold are combined into one "Remaining countries" row (only if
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
      key: REMAINING_COUNTRIES_KEY,
      countryIDs: grouped,
      isGroup: true,
    });
  }

  return rows;
}

/**
 * Sorts rows by value, largest first, keeping the "Remaining countries" group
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

/** Query parameter for the country filter, e.g. `?countries=<id>,<id>`. */
export const COUNTRIES_PARAM = "countries";

const COUNTRY_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Reads the country filter from `?countries=`. A missing or empty parameter
 * means all countries. Malformed and repeated IDs are dropped; IDs that are
 * not in the snapshot are ignored by the dashboard.
 */
export function parseCountriesParam(value: string | null): string[] {
  if (!value) return [];
  const ids = value
    .split(",")
    .map((id) => id.trim())
    .filter((id) => COUNTRY_ID_PATTERN.test(id));
  return Array.from(new Set(ids));
}

/** Writes the country filter to a query string; all countries removes it. */
export function setCountriesParam(
  search: string,
  countryIDs: string[],
): string {
  const params = new URLSearchParams(search);
  if (countryIDs.length > 0) params.set(COUNTRIES_PARAM, countryIDs.join(","));
  else params.delete(COUNTRIES_PARAM);
  // Keep the commas readable in shared links
  return params.toString().replace(/%2C/gi, ",");
}
