import { genderMappings } from "@/lib/constants/common-constants";
import {
  categories as allCategories,
  labelMappings,
} from "@/lib/constants/consumption-constants";
import { snapshotDay } from "@/lib/snapshots";
import { getMonthShortName } from "@/lib/utilities";
import {
  ActivityCounts,
  CategorySourceDetail,
  ConsumptionOrigin,
  CountryTotals,
  EnergyMode,
  LabelEntries,
  MetaData,
  MetaDataCountry,
  MetaDataSummary,
  OriginCounts,
  TimelineData,
  TimelineSeries,
} from "@/models/dashboard-data";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";
import { GlobalSummaryCategory } from "@/models/firestore/global-summary/city/category/global-summary-category";
import { GlobalSummaryCity } from "@/models/firestore/global-summary/city/global-summary-city";
import { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

const origins: ConsumptionOrigin[] = ["manual", "recurring", "pvInvestment"];

/** Counts in a snapshot must be non-negative safe integers. */
const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

/**
 * Reads a city's activity counts, or undefined if any of them (or the city's
 * user count) is missing or invalid. Each count is capped at the city's
 * user count, as no more accounts than the city has can be active.
 */
const readActivity = (
  users: GlobalSummaryCity["users"] | undefined,
): ActivityCounts | undefined => {
  if (
    !isCount(users?.userCount) ||
    !isCount(users.activeUsersLast28Days) ||
    !isCount(users.activeUsersPrevious28Days) ||
    !isCount(users.usersWithActiveRecurringRule)
  ) {
    return undefined;
  }
  const cap = (value: number) => Math.min(value, users.userCount);
  return {
    activeLast28Days: cap(users.activeUsersLast28Days),
    activePrevious28Days: cap(users.activeUsersPrevious28Days),
    withActiveRecurringRule: cap(users.usersWithActiveRecurringRule),
  };
};

/**
 * Reads a category's split by origin, or undefined if it is missing, has an
 * invalid count or does not add up to the category's consumption count.
 */
const readOrigin = (
  category: GlobalSummaryCategory,
): OriginCounts | undefined => {
  const byOrigin = category.consumptionsByOrigin;
  if (!byOrigin || !origins.every((origin) => isCount(byOrigin[origin]))) {
    return undefined;
  }
  const sum = byOrigin.manual + byOrigin.recurring + byOrigin.pvInvestment;
  if (sum !== (category.consumptionsCount ?? 0)) return undefined;
  return {
    manual: byOrigin.manual,
    recurring: byOrigin.recurring,
    pvInvestment: byOrigin.pvInvestment,
  };
};

const emptyOrigin = (): OriginCounts => ({
  manual: 0,
  recurring: 0,
  pvInvestment: 0,
});

const emptyActivity = (): ActivityCounts => ({
  activeLast28Days: 0,
  activePrevious28Days: 0,
  withActiveRecurringRule: 0,
});

const emptyCategoryDetail = (): CategorySourceDetail => ({
  count: 0,
  carbonEmissions: 0,
  energyExpended: 0,
  sources: [],
});

/**
 * Sums the cities of each country in a snapshot into one entry per country.
 * Tolerates missing arrays, which older snapshots may lack.
 *
 * Activity counts and the split by origin only exist in snapshots from
 * 7 December 2026. They are set when the snapshot has them. Activity is left
 * out for a country if any of its cities lacks valid counts, and the split
 * for a category of a country if any of its entries is missing or invalid,
 * so a partial sum is never shown as a total.
 */
export function getMetaData(
  globalSummaryData: GlobalSummary | undefined,
): MetaData {
  if (!globalSummaryData) return [];

  const cities = (globalSummaryData.countries ?? []).flatMap(
    (country) => country.cities ?? [],
  );
  // Whether the snapshot has the fields at all (even if some are invalid)
  const snapshotHasActivity = cities.some(
    (city) =>
      city.users?.activeUsersLast28Days !== undefined ||
      city.users?.activeUsersPrevious28Days !== undefined ||
      city.users?.usersWithActiveRecurringRule !== undefined,
  );
  const snapshotHasOrigin = cities.some((city) =>
    (city.categories ?? []).some(
      (category) => category.consumptionsByOrigin !== undefined,
    ),
  );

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
    let activity = snapshotHasActivity ? emptyActivity() : undefined;
    // Per category, so an invalid entry only hides that category's split
    const origin: Record<ConsumptionCategory, OriginCounts | undefined> = {
      electricity: snapshotHasOrigin ? emptyOrigin() : undefined,
      heating: snapshotHasOrigin ? emptyOrigin() : undefined,
      transportation: snapshotHasOrigin ? emptyOrigin() : undefined,
    };

    for (const city of country.cities ?? []) {
      entry.userCount += city.users?.userCount ?? 0;

      if (activity) {
        const cityActivity = readActivity(city.users);
        if (cityActivity) {
          activity.activeLast28Days += cityActivity.activeLast28Days;
          activity.activePrevious28Days += cityActivity.activePrevious28Days;
          activity.withActiveRecurringRule +=
            cityActivity.withActiveRecurringRule;
        } else {
          activity = undefined;
        }
      }

      for (const category of city.categories ?? []) {
        const detail = entry.consumptions[category.category];
        if (!detail) continue;

        detail.count += category.consumptionsCount ?? 0;
        detail.carbonEmissions += category.carbonEmissions ?? 0;
        detail.energyExpended += category.energyExpended ?? 0;

        const categoryOrigin = origin[category.category];
        if (categoryOrigin) {
          const entryOrigin = readOrigin(category);
          if (entryOrigin) {
            for (const key of origins) categoryOrigin[key] += entryOrigin[key];
          } else {
            origin[category.category] = undefined;
          }
        }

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

    if (activity) entry.activity = activity;
    for (const category of allCategories) {
      const categoryOrigin = origin[category];
      if (categoryOrigin)
        entry.consumptions[category].byOrigin = categoryOrigin;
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
    ...(country.activity && { activity: country.activity }),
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

/**
 * Sums the activity counts over the countries of one snapshot, like
 * {@link sumCountryTotals}. Returns undefined if any included country lacks
 * them (snapshots before 7 December 2026). Countries missing from the
 * snapshot count as 0.
 */
export function sumActivity(
  totals: CountryTotals[],
  countryIDs: string[] | undefined,
): ActivityCounts | undefined {
  if (!totals.some((country) => country.activity)) return undefined;
  const sum = emptyActivity();
  for (const country of totals) {
    if (countryIDs && !countryIDs.includes(country.countryID)) continue;
    if (!country.activity) return undefined;
    sum.activeLast28Days += country.activity.activeLast28Days;
    sum.activePrevious28Days += country.activity.activePrevious28Days;
    sum.withActiveRecurringRule += country.activity.withActiveRecurringRule;
  }
  return sum;
}

/**
 * Sums the split by origin of the given categories over the given countries,
 * or returns undefined if any of them lacks the split (snapshots before
 * 7 December 2026).
 */
export function sumConsumptionsByOrigin(
  metaData: MetaData,
  categories: ConsumptionCategory[],
): OriginCounts | undefined {
  const sum = emptyOrigin();
  for (const country of metaData) {
    for (const category of categories) {
      const byOrigin = country.consumptions[category].byOrigin;
      if (!byOrigin) return undefined;
      for (const key of origins) sum[key] += byOrigin[key];
    }
  }
  return sum;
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

  let activity: ActivityCounts | undefined = emptyActivity();
  for (const country of metaData) {
    summary.userCount += country.userCount;

    if (activity && country.activity) {
      activity.activeLast28Days += country.activity.activeLast28Days;
      activity.activePrevious28Days += country.activity.activePrevious28Days;
      activity.withActiveRecurringRule +=
        country.activity.withActiveRecurringRule;
    } else {
      activity = undefined;
    }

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

  if (metaData.length > 0 && activity) summary.activity = activity;
  const byOrigin = sumConsumptionsByOrigin(metaData, allCategories);
  if (metaData.length > 0 && byOrigin) summary.byOrigin = byOrigin;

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
 * Each user has one yearly label per category. With one category the count
 * is the number of users with each label. With several categories the counts
 * are added up, so they are numbers of labels (one per user and category),
 * not users: the snapshot does not say which labels belong to the same user.
 * The chart says so.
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

  return counts;
}
