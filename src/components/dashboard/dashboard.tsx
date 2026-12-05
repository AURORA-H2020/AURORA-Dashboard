"use client";

import { BlocksIcon, Globe, Info, UsersIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { ReactNode, useMemo, useState } from "react";
import { ActivityCard } from "@/components/dashboard/activityCard";
import { AutoReport } from "@/components/dashboard/autoReport";
import { ChangeReference } from "@/components/dashboard/changeSince";
import { ConsumptionTimelineChart } from "@/components/dashboard/charts/consumptionTimelineChart";
import { CountryUsersBarChart } from "@/components/dashboard/charts/countryUsersBarChart";
import { GenderByCountryChart } from "@/components/dashboard/charts/genderByCountryChart";
import { LabelSummary } from "@/components/dashboard/charts/labelSummary";
import { ConsumptionAverageCompare } from "@/components/dashboard/consumptionAverageCompare";
import { ConsumptionCardSummary } from "@/components/dashboard/consumptionCardSummary";
import { ConsumptionCardSummaryCategory } from "@/components/dashboard/consumptionCardSummaryCategory";
import { ConsumptionOriginSplit } from "@/components/dashboard/consumptionOriginSplit";
import { KpiCard } from "@/components/dashboard/kpiCard";
import { MultiSelectPopover } from "@/components/dashboard/multiSelectPopover";
import {
  ComparePicker,
  SnapshotPicker,
} from "@/components/dashboard/snapshotControls";
import { useCountryLabel } from "@/components/dashboard/useCountryLabel";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  categories,
  consumptionMapping,
} from "@/lib/constants/consumption-constants";
import {
  COUNTRIES_PARAM,
  getCountryColor,
  getCountryRows,
  parseCountriesParam,
  setCountriesParam,
} from "@/lib/countryRows";
import {
  ACTIVITY_DATA_SINCE,
  CompareSelection,
  SnapshotFile,
} from "@/lib/snapshots";
import {
  getCountryTotals,
  getMetaData,
  sumActivity,
  sumConsumptionCounts,
  sumConsumptionsByOrigin,
  sumCountryTotals,
} from "@/lib/transformData";
import { CountryTotals, SnapshotComparison } from "@/models/dashboard-data";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";
import { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

/**
 * The public dashboard: filters and snapshot selection at the top, headline
 * numbers with their change since the comparison snapshot, then the charts.
 *
 * Country filter: an empty selection means all countries. While all
 * countries are shown, countries with few users are grouped in the charts;
 * countries picked in the filter always show their own values.
 */
const Dashboard = ({
  globalSummaryData,
  snapshots,
  compareSelection,
  comparison,
}: {
  globalSummaryData: GlobalSummary;
  snapshots: SnapshotFile[];
  compareSelection: CompareSelection;
  comparison: SnapshotComparison;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();
  const { countryLabel } = useCountryLabel();

  // The country filter lives in the URL (`?countries=`), so links can be
  // shared. Updating it replaces the URL without loading the page again.
  const searchParams = useSearchParams();
  const pickedCountryIDs = useMemo(
    () => parseCountriesParam(searchParams.get(COUNTRIES_PARAM)),
    [searchParams],
  );
  const setPickedCountryIDs = (countryIDs: string[]) => {
    const query = setCountriesParam(window.location.search, countryIDs);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`,
    );
  };
  const [selectedCategories, setSelectedCategories] =
    useState<ConsumptionCategory[]>(categories);

  const allMetaData = useMemo(
    () => getMetaData(globalSummaryData),
    [globalSummaryData],
  );
  const currentTotals = useMemo(
    () => getCountryTotals(allMetaData),
    [allMetaData],
  );

  // Picked countries that are missing from this snapshot are ignored
  const { availableIDs, pickedIDs, countryIDs, metaData } = useMemo(() => {
    const availableIDs = allMetaData.map((country) => country.countryID);
    const pickedIDs = pickedCountryIDs.filter((id) =>
      availableIDs.includes(id),
    );
    const countryIDs = pickedIDs.length === 0 ? availableIDs : pickedIDs;
    const metaData = allMetaData.filter((country) =>
      countryIDs.includes(country.countryID),
    );
    return { availableIDs, pickedIDs, countryIDs, metaData };
  }, [allMetaData, pickedCountryIDs]);
  const isAllCountries = pickedIDs.length === 0;
  const rows = useMemo(
    () => getCountryRows(metaData, isAllCountries),
    [metaData, isAllCountries],
  );

  const reference: ChangeReference | undefined =
    comparison.status === "ok"
      ? {
          date: comparison.date,
          isLater: comparison.date > globalSummaryData.date,
        }
      : undefined;
  const previousTotals: CountryTotals[] | undefined =
    comparison.status === "ok" ? comparison.countries : undefined;

  // With all countries, each snapshot is summed on its own (countries that
  // only exist in one of them count there); otherwise both use the picked IDs
  const sumOf = (
    totals: CountryTotals[] | undefined,
    pick: (country: CountryTotals) => number,
  ) =>
    totals
      ? sumCountryTotals(totals, isAllCountries ? undefined : pickedIDs, pick)
      : undefined;

  const categoryCounts = (totals: CountryTotals[] | undefined) =>
    totals
      ? (Object.fromEntries(
          categories.map((category) => [
            category,
            sumOf(totals, (c) => c.consumptionsCount[category]),
          ]),
        ) as Record<ConsumptionCategory, number>)
      : undefined;

  // Activity counts and the split by origin are missing (undefined) in
  // snapshots before 7 December 2026, and where newer snapshots have invalid
  // or incomplete data; the cards then show a note instead
  const isBeforeDataSince = globalSummaryData.date < ACTIVITY_DATA_SINCE;
  const activityOf = (totals: CountryTotals[] | undefined) =>
    totals
      ? sumActivity(totals, isAllCountries ? undefined : pickedIDs)
      : undefined;
  const userCount = sumOf(currentTotals, (c) => c.userCount) ?? 0;
  const byOrigin = sumConsumptionsByOrigin(metaData, selectedCategories);

  const countryOptions = allMetaData
    .map((country) => ({
      value: country.countryID,
      label: countryLabel(country.countryID),
      hint: format.number(country.userCount),
      color: getCountryColor(country.countryID),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const countryTriggerLabel = isAllCountries
    ? t("dashboard.filter.allCountries", { count: availableIDs.length })
    : pickedIDs.length === 1
      ? countryLabel(pickedIDs[0])
      : t("dashboard.filter.countriesSelected", { count: pickedIDs.length });

  return (
    <>
      <div className="flex flex-col gap-2 rounded-lg border bg-card p-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Select
            value={
              selectedCategories.length > 1 ? "all" : selectedCategories[0]
            }
            onValueChange={(value) =>
              setSelectedCategories(
                value === "all" ? categories : [value as ConsumptionCategory],
              )
            }
          >
            <SelectTrigger className="sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t("dashboard.filter.allCategories")}
              </SelectItem>
              {consumptionMapping.map((e) => (
                <SelectItem key={e.category} value={e.category}>
                  {t(e.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <MultiSelectPopover
            className="sm:w-64"
            icon={<Globe className="h-4 w-4 shrink-0 opacity-70" />}
            options={countryOptions}
            selected={pickedIDs}
            onChange={setPickedCountryIDs}
            triggerLabel={countryTriggerLabel}
            listLabel={t("dashboard.filter.countries")}
            resetLabel={t("dashboard.filter.allCountries", {
              count: availableIDs.length,
            })}
            searchPlaceholder={t("dashboard.filter.searchCountries")}
            emptyText={t("dashboard.filter.noCountryFound")}
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <SnapshotPicker
            snapshots={snapshots}
            currentDate={globalSummaryData.date}
          />
          <ComparePicker
            snapshots={snapshots}
            currentDate={globalSummaryData.date}
            selection={compareSelection}
            comparison={comparison}
          />
        </div>
      </div>

      {metaData.length === 0 ? (
        <Alert variant="destructive" className="mt-4">
          <Info className="h-4 w-4" />
          <AlertTitle>{t("dashboard.filter.invalidData")}</AlertTitle>
        </Alert>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-4">
              <KpiCard
                className="h-auto"
                title={t("dashboard.card.userCount")}
                icon={UsersIcon}
                value={userCount}
                previous={sumOf(previousTotals, (c) => c.userCount)}
                reference={reference}
              />
              <ActivityCard
                current={activityOf(currentTotals)}
                previous={activityOf(previousTotals)}
                reference={reference}
                isBeforeDataSince={isBeforeDataSince}
              />
            </div>
            <KpiCard
              title={t("dashboard.card.individualConsumptions")}
              icon={BlocksIcon}
              value={
                sumOf(currentTotals, (c) =>
                  sumConsumptionCounts(c, selectedCategories),
                ) ?? 0
              }
              previous={sumOf(previousTotals, (c) =>
                sumConsumptionCounts(c, selectedCategories),
              )}
              reference={reference}
            >
              {selectedCategories.length > 1 ? (
                <ConsumptionCardSummary
                  current={categoryCounts(currentTotals)!}
                  previous={categoryCounts(previousTotals)}
                  reference={reference}
                />
              ) : (
                <ConsumptionCardSummaryCategory
                  metaData={metaData}
                  category={selectedCategories[0]}
                />
              )}
              <ConsumptionOriginSplit
                byOrigin={byOrigin}
                userCount={userCount}
                isBeforeDataSince={isBeforeDataSince}
              />
            </KpiCard>
          </div>

          <Card>
            <CardContent className="p-6">
              <CountryUsersBarChart
                metaData={metaData}
                rows={rows}
                title={t("dashboard.usersByCountry.title")}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <ConsumptionTimelineChart
                globalSummaryData={globalSummaryData}
                countryIDs={countryIDs}
                rows={rows}
                categories={selectedCategories}
                title={t("dashboard.consumptionTimeline.title")}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <LabelSummary
                globalSummaryData={globalSummaryData}
                rows={rows}
                categories={selectedCategories}
                title={t("dashboard.energylabels.title")}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <GenderByCountryChart
                metaData={metaData}
                rows={rows}
                title={t("dashboard.genderDistribution.title")}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <ConsumptionAverageCompare
                metaData={metaData}
                rows={rows}
                categories={selectedCategories}
                title={t("dashboard.averageCompare.title")}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <AutoReport metaData={metaData} isAllCountries={isAllCountries} />
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
};

export { Dashboard };
