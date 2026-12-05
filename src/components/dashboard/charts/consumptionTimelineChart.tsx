"use client";

import { Heading, Text } from "@radix-ui/themes";
import { InfoIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ReactNode, useMemo, useState } from "react";
import { DateRange } from "react-day-picker";
import { CategoryLineChart } from "@/components/charts/categoryCharts";
import { EnergyModeTabs } from "@/components/dashboard/energyModeTabs";
import { MultiSelectPopover } from "@/components/dashboard/multiSelectPopover";
import { NegativeValuesHint } from "@/components/dashboard/negativeValuesHint";
import { useCountryLabel } from "@/components/dashboard/useCountryLabel";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { MonthPicker } from "@/components/ui/month-picker";
import { getCountryColor, SMALLER_COUNTRIES_COLOR } from "@/lib/countryRows";
import { getTimelineData } from "@/lib/transformData";
import {
  getYearsInSummary,
  valueFormatterCarbon,
  valueFormatterEnergy,
} from "@/lib/utilities";
import {
  CountryRow,
  EnergyMode,
  TimelineSeries,
} from "@/models/dashboard-data";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";
import { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

const TOTAL_COLOR = "#475569"; // slate-600

/**
 * Monthly average per user over time. By default it shows one line for the
 * whole selection; single countries can be added as extra lines.
 */
const ConsumptionTimelineChart = ({
  globalSummaryData,
  countryIDs,
  rows,
  categories,
  title,
}: {
  globalSummaryData: GlobalSummary;
  countryIDs: string[];
  rows: CountryRow[];
  categories: ConsumptionCategory[];
  title: string;
}): ReactNode => {
  const t = useTranslations();
  const locale = useLocale();
  const { rowLabel } = useCountryLabel();

  const snapshotYear = new Date(globalSummaryData.date).getFullYear();
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: new Date(snapshotYear - 1, 0, 1),
    to: new Date(snapshotYear, 11, 31),
  });
  const [energyMode, setEnergyMode] = useState<EnergyMode>("carbon");
  const [shownKeys, setShownKeys] = useState<string[]>([]);

  // Rows that are no longer part of the selection are dropped
  const shownRows = useMemo(
    () => rows.filter((row) => shownKeys.includes(row.key)),
    [rows, shownKeys],
  );
  const totalLabel = t("country.allSelectedCountries");

  const series: TimelineSeries[] = useMemo(
    () => [
      { label: totalLabel, countryIDs },
      ...shownRows.map((row) => ({
        label: rowLabel(row),
        countryIDs: row.countryIDs,
      })),
    ],
    [totalLabel, countryIDs, shownRows, rowLabel],
  );

  const isValidRange =
    dateRange?.from && dateRange?.to && dateRange.from < dateRange.to;

  const data = useMemo(
    () =>
      isValidRange
        ? getTimelineData(globalSummaryData, {
            mode: energyMode,
            categories,
            from: dateRange.from!,
            to: dateRange.to!,
            series,
            locale,
          })
        : [],
    [
      globalSummaryData,
      energyMode,
      categories,
      dateRange,
      isValidRange,
      series,
      locale,
    ],
  );

  const options = rows.map((row) => ({
    value: row.key,
    label: rowLabel(row),
    color: row.isGroup ? SMALLER_COUNTRIES_COLOR : getCountryColor(row.key),
  }));

  return (
    <>
      <Heading as="h2">{title}</Heading>
      <Text as="p" size="2" className="mt-1 text-muted-foreground">
        {t("dashboard.consumptionTimeline.description")}
      </Text>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-4">
        <EnergyModeTabs value={energyMode} onChange={setEnergyMode} />
        <MonthPicker
          dateRange={dateRange}
          validYears={getYearsInSummary(globalSummaryData)}
          onChange={setDateRange}
        />
        <MultiSelectPopover
          className="sm:w-64"
          options={options}
          selected={shownRows.map((row) => row.key)}
          onChange={setShownKeys}
          triggerLabel={
            shownRows.length === 0
              ? t("dashboard.consumptionTimeline.totalOnly")
              : t("dashboard.consumptionTimeline.totalAndCountries", {
                  count: shownRows.length,
                })
          }
          resetLabel={t("dashboard.consumptionTimeline.totalOnly")}
          searchPlaceholder={t("dashboard.filter.searchCountries")}
          emptyText={t("dashboard.filter.noCountryFound")}
        />
      </div>

      {isValidRange ? (
        <CategoryLineChart
          className="mt-8"
          data={data}
          index="dateString"
          categories={series.map((e) => e.label)}
          colors={[
            TOTAL_COLOR,
            ...shownRows.map((row) =>
              row.isGroup ? SMALLER_COUNTRIES_COLOR : getCountryColor(row.key),
            ),
          ]}
          emphasize={totalLabel}
          valueFormatter={
            energyMode === "carbon"
              ? valueFormatterCarbon
              : valueFormatterEnergy
          }
          yAxisWidth={60}
        />
      ) : (
        <Alert variant="destructive" className="mt-8">
          <InfoIcon className="h-4 w-4" />
          <AlertTitle>{t("dashboard.card.invalidDateRange")}</AlertTitle>
        </Alert>
      )}
      <NegativeValuesHint className="mt-4" categories={categories} />
    </>
  );
};

export { ConsumptionTimelineChart };
