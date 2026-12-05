import type { ConsumptionCategory } from "../../../consumption/consumption-category";
import type { GlobalSummaryCategorySource } from "./category-source/global-summary-category-source";
import type { GlobalSummaryConsumptionsByOrigin } from "./global-summary-consumptions-by-origin";
import type { GlobalSummaryCategoryTemporalYear } from "./temporal/global-summary-category-temporal-year";

export interface GlobalSummaryCategory {
  category: ConsumptionCategory; // Consumption category.
  carbonEmissions: number; // Total carbon emission in period.
  energyExpended: number; // Total energy used in period.
  consumptionsCount: number; // Number of consumptions
  /** consumptionsCount split by origin marker. Only in snapshots from 7 December 2026. */
  consumptionsByOrigin?: GlobalSummaryConsumptionsByOrigin;
  activeUsers?: number; // Number of users included in period.
  categorySource: GlobalSummaryCategorySource[];
  temporal: GlobalSummaryCategoryTemporalYear[];
}
