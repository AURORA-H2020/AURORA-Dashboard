import { Heading } from "@radix-ui/themes";
import { useFormatter, useTranslations } from "next-intl";
import { ReactNode } from "react";
import { BarList } from "@/components/charts/categoryCharts";
import { useCountryLabel } from "@/components/dashboard/useCountryLabel";
import {
  getCountryColor,
  REMAINING_COUNTRIES_COLOR,
  SMALL_COUNTRY_THRESHOLD,
  sortRowsByValue,
} from "@/lib/countryRows";
import { CountryRow, MetaData } from "@/models/dashboard-data";

/**
 * App users per country as sorted horizontal bars, with the "Remaining
 * countries (N)" group last and a note listing the countries in it.
 */
const CountryUsersBarChart = ({
  metaData,
  rows,
  title,
}: {
  metaData: MetaData;
  rows: CountryRow[];
  title: string;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();
  const { countryLabel, rowLabel } = useCountryLabel();

  const userCount = (countryIDs: string[]) =>
    metaData
      .filter((country) => countryIDs.includes(country.countryID))
      .reduce((sum, country) => sum + country.userCount, 0);

  const data = sortRowsByValue(
    rows.map((row) => ({
      key: row.key,
      isGroup: row.isGroup,
      name: rowLabel(row),
      value: userCount(row.countryIDs),
      color: row.isGroup ? REMAINING_COUNTRIES_COLOR : getCountryColor(row.key),
    })),
  );

  const group = rows.find((row) => row.isGroup);
  const groupNames = group?.countryIDs
    .map(countryLabel)
    .sort((a, b) => a.localeCompare(b));

  return (
    <>
      <Heading as="h2">{title}</Heading>
      <BarList
        className="mt-6"
        data={data}
        sorted={false}
        valueFormatter={(value) => format.number(value)}
      />
      {groupNames && (
        <p className="mt-4 max-w-prose text-sm text-muted-foreground">
          {t("dashboard.remainingCountries.note", {
            count: groupNames.length,
            threshold: SMALL_COUNTRY_THRESHOLD,
            countries: groupNames.join(", "),
          })}
        </p>
      )}
    </>
  );
};

export { CountryUsersBarChart };
