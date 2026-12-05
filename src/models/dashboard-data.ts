import type { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";

export type MetaData = MetaDataCountry[];

export interface MetaDataCountry {
  countryID: string;
  userCount: number;
  consumptions: ConsumptionsDetail;
  genders: MetaDataGenders;
}

export interface MetaDataGenders {
  male: number;
  female: number;
  nonBinary: number;
  other: number;
}

export interface ConsumptionsDetail {
  electricity: CategorySourceDetail;
  heating: CategorySourceDetail;
  transportation: CategorySourceDetail;
}

export interface CategorySourceDetail {
  count: number;
  carbonEmissions: number;
  energyExpended: number;
  sources: { source: string; count: number }[];
}

/**
 * Headline counts of one country in one snapshot. Used for the current
 * snapshot and the comparison snapshot, so "change since" works the same for
 * every number in here. New counts (e.g. active accounts) can be added as
 * optional fields.
 */
export interface CountryTotals {
  countryID: string;
  userCount: number;
  consumptionsCount: Record<ConsumptionCategory, number>;
}

/**
 * The comparison snapshot as passed from the server to the dashboard: only
 * the totals per country, not the whole snapshot.
 */
export type SnapshotComparison =
  | {
      status: "ok";
      date: number;
      /** Requested Berlin day (YYYY-MM-DD), to tell when the nearest snapshot was used. */
      requestedDay: string;
      countries: CountryTotals[];
    }
  | { status: "noEarlierSnapshot" | "sameSnapshot" | "unavailable" };

/**
 * A row in a per-country chart: one country, or several small countries
 * grouped together.
 */
export interface CountryRow {
  key: string;
  countryIDs: string[];
  isGroup: boolean;
}

export interface TimelineData {
  date?: Date;
  dateString?: string;
  [key: string]: any;
}

export interface TimelineSeries {
  label: string;
  countryIDs: string[];
}

export interface LabelEntries {
  "A+": number;
  A: number;
  B: number;
  C: number;
  D: number;
  E: number;
  F: number;
  G: number;
}

export type EnergyMode = "carbon" | "energy";

export type CalculationMode = "absolute" | "relative";

export interface CategoryTotals {
  count: number;
  carbonEmissions: number;
  energyExpended: number;
}

export interface MetaDataSummary {
  userCount: number;
  consumptions: Record<ConsumptionCategory | "total", CategoryTotals>;
  genders: MetaDataGenders;
}
