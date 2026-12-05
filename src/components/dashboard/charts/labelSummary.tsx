"use client";

import { Flex, Heading } from "@radix-ui/themes";
import { Info } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { ReactNode, useMemo, useState } from "react";
import { LabelInfoModal } from "@/components/app/common/modals/labelInfoModal";
import { CategoryBarChart } from "@/components/charts/categoryCharts";
import { CalculationModeSelect } from "@/components/dashboard/calculationModeSelect";
import { EnergyModeTabs } from "@/components/dashboard/energyModeTabs";
import { useCountryLabel } from "@/components/dashboard/useCountryLabel";
import { useSnapshotScopedState } from "@/components/dashboard/useSnapshotScopedState";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { labelMappings } from "@/lib/constants/consumption-constants";
import { sortRowsByValue } from "@/lib/countryRows";
import { snapshotDay } from "@/lib/snapshots";
import { getLabelCounts } from "@/lib/transformData";
import { getYearsInSummary, valueFormatterPercentage } from "@/lib/utilities";
import {
  CalculationMode,
  CountryRow,
  EnergyMode,
} from "@/models/dashboard-data";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";
import { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

/**
 * Energy labels per country for one year, as stacked bars. Countries are
 * sorted by the number of labels; countries without labels are left out.
 */
const LabelSummary = ({
  globalSummaryData,
  rows,
  categories,
  title,
}: {
  globalSummaryData: GlobalSummary;
  rows: CountryRow[];
  categories: ConsumptionCategory[];
  title: string;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();
  const { rowLabel } = useCountryLabel();
  // With several categories the bars count labels, not users
  const countsLabels = categories.length > 1;

  const years = getYearsInSummary(globalSummaryData);
  // Default: the snapshot's (Berlin) year, or the latest year with data.
  // Reset when another snapshot is selected.
  const snapshotYear = snapshotDay(globalSummaryData.date).slice(0, 4);

  const [calculationMode, setCalculationMode] =
    useState<CalculationMode>("absolute");
  const [energyMode, setEnergyMode] = useState<EnergyMode>("carbon");
  const [selectedYear, setSelectedYear] = useSnapshotScopedState<string>(
    globalSummaryData.date,
    years.includes(snapshotYear) ? snapshotYear : (years[0] ?? snapshotYear),
    (year) => years.includes(year),
  );

  const data = useMemo(() => {
    const rowData = rows.map((row) => {
      const counts = getLabelCounts(
        globalSummaryData,
        row.countryIDs,
        energyMode,
        categories,
        selectedYear,
      );
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      const values = Object.fromEntries(
        Object.entries(counts).map(([label, count]) => [
          label,
          calculationMode === "absolute" ? count : count / total,
        ]),
      );
      return {
        ...values,
        country: rowLabel(row),
        isGroup: row.isGroup,
        value: total,
      };
    });

    return sortRowsByValue(rowData.filter((row) => row.value > 0));
  }, [
    globalSummaryData,
    rows,
    energyMode,
    categories,
    selectedYear,
    calculationMode,
    rowLabel,
  ]);

  return (
    <>
      <Flex className="gap-2 gap-x-4" align="center">
        <Heading as="h2">{title}</Heading>
        <LabelInfoModal>
          <Button variant="ghost" size="icon">
            <Info />
          </Button>
        </LabelInfoModal>
      </Flex>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:gap-x-4">
        <EnergyModeTabs value={energyMode} onChange={setEnergyMode} />
        <div className="flex gap-2 sm:gap-x-4">
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-1/2 md:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={year}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <CalculationModeSelect
            className="w-1/2 md:w-[180px]"
            value={calculationMode}
            onChange={setCalculationMode}
          />
        </div>
      </div>
      {countsLabels && (
        <p className="mt-4 text-sm text-muted-foreground">
          {calculationMode === "absolute"
            ? t("dashboard.energylabels.axisLabels")
            : t("dashboard.energylabels.axisShares")}
        </p>
      )}
      <CategoryBarChart
        className="mt-4"
        style={{ height: `${data.length * 40 + 80}px` }}
        yAxisWidth={120}
        data={data}
        index="country"
        categories={labelMappings.map((label) => label.label)}
        colors={labelMappings.map((label) => label.color)}
        valueFormatter={
          calculationMode === "absolute"
            ? (value) => format.number(value)
            : valueFormatterPercentage
        }
        tooltipValueFormatter={
          countsLabels
            ? (value) =>
                calculationMode === "absolute"
                  ? t("dashboard.energylabels.tooltipLabels", { count: value })
                  : t("dashboard.energylabels.tooltipShare", {
                      percent: valueFormatterPercentage(value),
                    })
            : undefined
        }
        stacked
        relative={calculationMode === "relative"}
        layout="vertical"
      />
    </>
  );
};

export { LabelSummary };
