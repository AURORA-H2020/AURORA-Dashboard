import { genderMappings } from "@/lib/constants/common-constants";
import {
  categories as allCategories,
  labelMappings,
} from "@/lib/constants/consumption-constants";
import { snapshotDay } from "@/lib/snapshots";
import { getMonthShortName } from "@/lib/utilities";
import {
  CategorySourceDetail,
  CountryTotals,
  EnergyMode,
  LabelEntries,
  MetaData,
  MetaDataCountry,
  MetaDataSummary,
  TimelineData,
  TimelineSeries,
} from "@/models/dashboard-data";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";
import { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

const emptyCategoryDetail = (): CategorySourceDetail => ({
  count: 0,
  carbonEmissions: 0,
  energyExpended: 0,
  sources: [],
});

/**
 * Sums the cities of each country in a snapshot into one entry per country.
 * Tolerates missing arrays, which older snapshots may lack.
 */
export function getMetaData(
  globalSummaryData: GlobalSummary | undefined,
): MetaData {
  if (!globalSummaryData) return [];

  return (globalSummaryData.countries ?? []).map((country) => {
    const entry: MetaDataCountry = {
      countryID: country.countryID,
      userCount: 0,
      consumptions: {
        electricity: emptyCategoryDetail(),
        heating: emptyCategoryDetail(),
        transportation: emptyCategoryDetail(),
      },
      genders: { male: 0, female: 0, nonBinary: 0, other: 0 },
    };

    for (const city of country.cities ?? []) {
      entry.userCount += city.users?.userCount ?? 0;

      for (const category of city.categories ?? []) {
        const detail = entry.consumptions[category.category];
        if (!detail) continue;

        detail.count += category.consumptionsCount ?? 0;
        detail.carbonEmissions += category.carbonEmissions ?? 0;
        detail.energyExpended += category.energyExpended ?? 0;

        for (const source of category.categorySource ?? []) {
          let current = detail.sources.find((e) => e.source === source.source);
          if (!current) {
            current = { source: source.source, count: 0 };
            detail.sources.push(current);
          }
          current.count += source.count ?? 0;
        }
      }

      for (const gender of genderMappings) {
        const found = city.users?.genders?.find(
          (e) => e.demographicCategory === gender.key,
        );
        entry.genders[gender.key] += found?.count ?? 0;
      }
    }

    return entry;
  });
}

/** Reduces the per-country entries to the counts used for "change since". */
export function getCountryTotals(metaData: MetaData): CountryTotals[] {
  return metaData.map((country) => ({
    countryID: country.countryID,
    userCount: country.userCount,
    consumptionsCount: {
      electricity: country.consumptions.electricity.count,
      heating: country.consumptions.heating.count,
      transportation: country.consumptions.transportation.count,
    },
  }));
}

/**
 * Sums one count over the countries of one snapshot.
 *
 * @param countryIDs - The countries to include, or undefined for all
 *   countries of this snapshot. Countries missing from the snapshot (e.g.
 *   not yet present in an older one) count as 0.
 */
export function sumCountryTotals(
  totals: CountryTotals[],
  countryIDs: string[] | undefined,
  pick: (country: CountryTotals) => number,
): number {
  return totals
    .filter((country) => !countryIDs || countryIDs.includes(country.countryID))
    .reduce((sum, country) => sum + pick(country), 0);
}

/** Sums the given categories' consumption counts of one country. */
export function sumConsumptionCounts(
  country: CountryTotals,
  categories: ConsumptionCategory[],
): number {
  return categories.reduce(
    (sum, category) => sum + (country.consumptionsCount[category] ?? 0),
    0,
  );
}

/**
 * Sums the per-country entries into one summary.
 *
 * Emissions and energy are rounded per country before they are added up (and
 * the total per country is rounded once), as the dashboard has always done,
 * so published figures stay the same.
 */
export function getMetaDataSummary(metaData: MetaData): MetaDataSummary {
  const summary: MetaDataSummary = {
    userCount: 0,
    consumptions: {
      electricity: { count: 0, carbonEmissions: 0, energyExpended: 0 },
      heating: { count: 0, carbonEmissions: 0, energyExpended: 0 },
      transportation: { count: 0, carbonEmissions: 0, energyExpended: 0 },
      total: { count: 0, carbonEmissions: 0, energyExpended: 0 },
    },
    genders: { male: 0, female: 0, nonBinary: 0, other: 0 },
  };

  for (const country of metaData) {
    summary.userCount += country.userCount;

    for (const gender of Object.keys(summary.genders)) {
      summary.genders[gender] += country.genders[gender];
    }

    const countryTotal = { count: 0, carbonEmissions: 0, energyExpended: 0 };
    for (const category of allCategories) {
      const source = country.consumptions[category];
      const target = summary.consumptions[category];
      target.count += source.count;
      target.carbonEmissions += Math.round(source.carbonEmissions);
      target.energyExpended += Math.round(source.energyExpended);
      countryTotal.count += source.count;
      countryTotal.carbonEmissions += source.carbonEmissions;
      countryTotal.energyExpended += source.energyExpended;
    }
    summary.consumptions.total.count += countryTotal.count;
    summary.consumptions.total.carbonEmissions += Math.round(
      countryTotal.carbonEmissions,
    );
    summary.consumptions.total.energyExpended += Math.round(
      countryTotal.energyExpended,
    );
  }

  return summary;
}

/**
 * Average consumption per app user for the given categories: the sum over the
 * countries divided by their users.
 */
export function getAveragePerUser(
  summary: MetaDataSummary,
  categories: ConsumptionCategory[],
  mode: EnergyMode,
): number {
  if (summary.userCount === 0) return 0;
  const key = mode === "carbon" ? "carbonEmissions" : "energyExpended";
  const total = categories.reduce(
    (sum, category) => sum + summary.consumptions[category][key],
    0,
  );
  return total / summary.userCount;
}

/**
 * Monthly average per user for each series (the whole selection or single
 * countries), for the timeline chart.
 *
 * In the export, each city has per category, year and month:
 * - carbonEmissions / energyExpended: the sum over the city's users of their
 *   monthly totals (from their consumption summaries)
 * - activeUsers: the number of users with a consumption summary for that
 *   month. Summaries list every category, so this is the same for each
 *   category of a city and month.
 *
 * The average of a series is therefore a weighted average:
 *
 *   average(month) = Σ cities Σ selected categories value
 *                    / Σ cities activeUsers(city, month)
 *
 * where activeUsers(city, month) is taken once per city (the maximum over its
 * categories, to be safe). Months without active users are left out.
 *
 * Only complete months are shown: the month of the snapshot is still running
 * (the export at 00:30 covers the days before), so it and later months are
 * left out. Otherwise the last point would look like a sharp drop.
 */
export function getTimelineData(
  globalSummaryData: GlobalSummary | undefined,
  options: {
    mode: EnergyMode;
    categories: ConsumptionCategory[];
    from: Date;
    to: Date;
    series: TimelineSeries[];
    locale: string;
  },
): TimelineData[] {
  if (!globalSummaryData) return [];

  const { mode, categories, from, to, series, locale } = options;
  // First day of the snapshot's month, in the export's time zone
  const [snapshotYear, snapshotMonth] = snapshotDay(globalSummaryData.date)
    .split("-")
    .map(Number);
  const firstIncompleteMonth = new Date(snapshotYear, snapshotMonth - 1, 1);
  const valueKey = mode === "carbon" ? "carbonEmissions" : "energyExpended";

  // Per series and month (keyed by year*12+month-1): value sum and user sum
  const sums = new Map<string, Map<number, { value: number; users: number }>>();

  for (const { label, countryIDs } of series) {
    const seriesSums = new Map<number, { value: number; users: number }>();
    sums.set(label, seriesSums);

    for (const country of globalSummaryData.countries ?? []) {
      if (!countryIDs.includes(country.countryID)) continue;

      for (const city of country.cities ?? []) {
        const cityUsers = new Map<number, number>();
        const cityValues = new Map<number, number>();

        for (const category of city.categories ?? []) {
          const isSelected = categories.includes(category.category);

          for (const year of category.temporal ?? []) {
            for (const month of year.data ?? []) {
              const key = Number(year.year) * 12 + month.month - 1;
              cityUsers.set(
                key,
                Math.max(cityUsers.get(key) ?? 0, month.activeUsers ?? 0),
              );
              if (isSelected) {
                cityValues.set(
                  key,
                  (cityValues.get(key) ?? 0) + (month[valueKey] ?? 0),
                );
              }
            }
          }
        }

        for (const [key, users] of Array.from(cityUsers)) {
          const current = seriesSums.get(key) ?? { value: 0, users: 0 };
          current.value += cityValues.get(key) ?? 0;
          current.users += users;
          seriesSums.set(key, current);
        }
      }
    }
  }

  const monthKeys = new Set<number>();
  for (const seriesSums of Array.from(sums.values())) {
    for (const key of Array.from(seriesSums.keys())) monthKeys.add(key);
  }

  return Array.from(monthKeys)
    .sort((a, b) => a - b)
    .map((key) => new Date(Math.floor(key / 12), key % 12, 1))
    .filter((date) => date >= from && date <= to && date < firstIncompleteMonth)
    .map((date) => {
      const key = date.getFullYear() * 12 + date.getMonth();
      const entry: TimelineData = {
        date,
        dateString: `${getMonthShortName(date.getMonth() + 1, locale)} ${date.getFullYear()}`,
      };
      for (const [label, seriesSums] of Array.from(sums)) {
        const month = seriesSums.get(key);
        if (month && month.users > 0) {
          entry[label] = month.value / month.users;
        }
      }
      return entry;
    });
}

/**
 * Counts the energy labels of the given countries in one year.
 *
 * Each user has one yearly label per category. The snapshot only has counts
 * per category, not which labels belong to the same user, so with several
 * categories each user's label in each category counts 1 / (number of
 * selected categories). That way every user adds up to one in total (less if
 * some of their labels are unknown, as unknown labels are not shown). With a
 * single category the counts are whole users, as before.
 */
export function getLabelCounts(
  globalSummaryData: GlobalSummary | undefined,
  countryIDs: string[],
  mode: EnergyMode,
  categories: ConsumptionCategory[],
  year: string,
): LabelEntries {
  const counts: LabelEntries = {
    "A+": 0,
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    E: 0,
    F: 0,
    G: 0,
  };
  const key = mode === "carbon" ? "carbonEmissions" : "energyExpended";

  for (const country of globalSummaryData?.countries ?? []) {
    if (!countryIDs.includes(country.countryID)) continue;

    for (const city of country.cities ?? []) {
      for (const category of city.categories ?? []) {
        if (!categories.includes(category.category)) continue;

        const thisYear = category.temporal?.find((e) => e.year === year);
        for (const { label } of labelMappings) {
          const found = thisYear?.categoryLabels?.find(
            (e) => e.label === label,
          );
          counts[label] += found?.[key] ?? 0;
        }
      }
    }
  }

  const weight = categories.length > 1 ? 1 / categories.length : 1;
  for (const { label } of labelMappings) {
    counts[label] *= weight;
  }

  return counts;
}
