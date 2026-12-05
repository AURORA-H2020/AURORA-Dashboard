import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { countriesMapping } from "@/lib/constants/common-constants";
import { CountryRow } from "@/models/dashboard-data";

/**
 * Returns a function that gives the translated name of a country, or of the
 * "Remaining countries" group for a group row.
 */
export const useCountryLabel = () => {
  const t = useTranslations();

  const countryLabel = useCallback(
    (countryID: string): string => {
      const nameKey = countriesMapping.find((e) => e.ID === countryID)?.name;
      return nameKey ? t(nameKey) : countryID;
    },
    [t],
  );

  const rowLabel = useCallback(
    (row: CountryRow): string =>
      row.isGroup
        ? t("dashboard.remainingCountries.label", {
            count: row.countryIDs.length,
          })
        : countryLabel(row.key),
    [t, countryLabel],
  );

  return { countryLabel, rowLabel };
};
