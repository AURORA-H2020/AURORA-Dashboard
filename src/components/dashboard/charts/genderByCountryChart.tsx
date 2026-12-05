import { Heading } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { ReactNode, useMemo, useState } from "react";
import { CategoryBarChart } from "@/components/charts/categoryCharts";
import { CalculationModeSelect } from "@/components/dashboard/calculationModeSelect";
import { useCountryLabel } from "@/components/dashboard/useCountryLabel";
import { genderMappings } from "@/lib/constants/common-constants";
import { sortRowsByValue } from "@/lib/countryRows";
import { getMetaDataSummary } from "@/lib/transformData";
import {
  valueFormatterAbsolute,
  valueFormatterPercentage,
} from "@/lib/utilities";
import { CalculationMode, CountryRow, MetaData } from "@/models/dashboard-data";

/**
 * Gender distribution per country as stacked bars, sorted by the number of
 * users who stated a gender. Countries without any are left out.
 */
const GenderByCountryChart = ({
  metaData,
  rows,
  title,
}: {
  metaData: MetaData;
  rows: CountryRow[];
  title: string;
}): ReactNode => {
  const t = useTranslations();
  const { rowLabel } = useCountryLabel();

  const [calculationMode, setCalculationMode] =
    useState<CalculationMode>("absolute");

  const data = useMemo(() => {
    const rowData = rows.map((row) => {
      const { genders } = getMetaDataSummary(
        metaData.filter((country) =>
          row.countryIDs.includes(country.countryID),
        ),
      );
      const total = genderMappings.reduce(
        (sum, gender) => sum + genders[gender.key],
        0,
      );
      const values = Object.fromEntries(
        genderMappings.map((gender) => [
          t(gender.label),
          calculationMode === "relative"
            ? genders[gender.key] / total
            : genders[gender.key],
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
  }, [metaData, rows, calculationMode, rowLabel, t]);

  return (
    <>
      <Heading as="h2">{title}</Heading>
      <div className="mb-6 mt-6">
        <CalculationModeSelect
          value={calculationMode}
          onChange={setCalculationMode}
        />
      </div>
      <CategoryBarChart
        className="mt-4"
        style={{ height: `${data.length * 40 + 80}px` }}
        yAxisWidth={120}
        data={data}
        index="country"
        categories={genderMappings.map((gender) => t(gender.label))}
        colors={genderMappings.map((gender) => gender.color)}
        valueFormatter={
          calculationMode === "absolute"
            ? valueFormatterAbsolute
            : valueFormatterPercentage
        }
        stacked
        relative={calculationMode === "relative"}
        layout="vertical"
      />
    </>
  );
};

export { GenderByCountryChart };
