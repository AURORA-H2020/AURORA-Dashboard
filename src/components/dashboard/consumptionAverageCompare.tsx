"use client";

import { Heading } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { ReactNode, useState } from "react";
import { BarList } from "@/components/charts/categoryCharts";
import { EnergyModeTabs } from "@/components/dashboard/energyModeTabs";
import { NegativeValuesHint } from "@/components/dashboard/negativeValuesHint";
import { useCountryLabel } from "@/components/dashboard/useCountryLabel";
import {
  getCountryColor,
  REMAINING_COUNTRIES_COLOR,
  sortRowsByValue,
} from "@/lib/countryRows";
import { getAveragePerUser, getMetaDataSummary } from "@/lib/transformData";
import { valueFormatterCarbon, valueFormatterEnergy } from "@/lib/utilities";
import { CountryRow, EnergyMode, MetaData } from "@/models/dashboard-data";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";

/**
 * Average consumption per app user: one figure for the whole selection, then
 * one bar per country, largest first. Countries with an average of exactly
 * zero (no consumptions in the selected categories) are left out.
 */
const ConsumptionAverageCompare = ({
  metaData,
  rows,
  categories,
  title,
}: {
  metaData: MetaData;
  rows: CountryRow[];
  categories: ConsumptionCategory[];
  title: string;
}): ReactNode => {
  const t = useTranslations();
  const { rowLabel } = useCountryLabel();
  const [energyMode, setEnergyMode] = useState<EnergyMode>("carbon");

  const valueFormatter =
    energyMode === "carbon" ? valueFormatterCarbon : valueFormatterEnergy;

  const average = (countryIDs: string[]) =>
    getAveragePerUser(
      getMetaDataSummary(
        metaData.filter((country) => countryIDs.includes(country.countryID)),
      ),
      categories,
      energyMode,
    );

  const data = sortRowsByValue(
    rows
      .map((row) => ({
        key: row.key,
        isGroup: row.isGroup,
        name: rowLabel(row),
        value: average(row.countryIDs),
        color: row.isGroup
          ? REMAINING_COUNTRIES_COLOR
          : getCountryColor(row.key),
      }))
      .filter((row) => row.value !== 0),
  );

  const overall = average(metaData.map((country) => country.countryID));

  return (
    <>
      <Heading as="h2">{title}</Heading>
      <div className="mt-6 flex">
        <EnergyModeTabs value={energyMode} onChange={setEnergyMode} />
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        {t("country.allSelectedCountries")}:{" "}
        <span className="text-lg font-semibold tabular-nums text-foreground">
          {valueFormatter(overall)}
        </span>
      </p>
      <BarList
        className="mt-4"
        data={data}
        sorted={false}
        valueFormatter={valueFormatter}
      />
      <NegativeValuesHint className="mt-4" categories={categories} />
    </>
  );
};

export { ConsumptionAverageCompare };
