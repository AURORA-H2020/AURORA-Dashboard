import { Heading, Text } from "@radix-ui/themes";
import { useFormatter, useTranslations } from "next-intl";
import { ReactNode } from "react";
import { NegativeValuesHint } from "@/components/dashboard/negativeValuesHint";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  carbonUnitWeight,
  countriesMapping,
} from "@/lib/constants/common-constants";
import { categories } from "@/lib/constants/consumption-constants";
import { getMetaDataSummary } from "@/lib/transformData";
import { MetaData } from "@/models/dashboard-data";

/**
 * A written report on the selected countries, in one collapsed section.
 * With a custom selection of several countries, each country also gets its
 * own paragraph.
 *
 * @param props.metaData - The selected countries.
 * @param props.isAllCountries - Whether all countries are selected.
 */
const AutoReport = ({
  metaData,
  isAllCountries,
}: {
  metaData: MetaData;
  isAllCountries: boolean;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();

  const countryName = (countryID: string, special = false): string => {
    const country = countriesMapping.find((e) => e.ID === countryID);
    const key = special ? country?.nameSpecial : country?.name;
    return key ? t(key) : countryID;
  };

  const sortedCountryIDs = metaData
    .map((country) => country.countryID)
    .sort((a, b) => countryName(a).localeCompare(countryName(b)));

  const joinCountries = (countryIDs: string[]): string => {
    const names = countryIDs.map((id) => countryName(id, true));
    if (names.length <= 1) return names[0] ?? "";
    const last = names.pop();
    return `${names.join(", ")} ${t("common.and")} ${last}`;
  };

  const report = (countryIDs: string[], countriesText: string) => {
    const data = getMetaDataSummary(
      metaData.filter((country) => countryIDs.includes(country.countryID)),
    );
    const unit = carbonUnitWeight();
    const n = (value: number) => format.number(Math.round(value));

    return (
      <Text as="p" className="text-md">
        {t("dashboard.autoReport.reportSnippets.accountsCreated", {
          countries: countriesText,
          userCount: n(data.userCount),
        })}{" "}
        {t("dashboard.autoReport.reportSnippets.genderDistribution", {
          femaleCount: n(data.genders.female),
          maleCount: n(data.genders.male),
          nonBinaryCount: n(data.genders.nonBinary),
          otherCount: n(data.genders.other),
        })}{" "}
        {t("dashboard.autoReport.reportSnippets.totalConsumptions", {
          totalConsumptions: n(data.consumptions.total.count),
        })}{" "}
        {t("dashboard.autoReport.reportSnippets.consumptionBreakdown", {
          transportationCount: n(data.consumptions.transportation.count),
          electricityCount: n(data.consumptions.electricity.count),
          heatingCount: n(data.consumptions.heating.count),
        })}{" "}
        {t("dashboard.autoReport.reportSnippets.totalEmissions", {
          totalEmissions: n(data.consumptions.total.carbonEmissions),
          unit,
          totalEnergy: n(data.consumptions.total.energyExpended),
        })}{" "}
        {t("dashboard.autoReport.reportSnippets.emissionsByCategory", {
          transportationEmissions: n(
            data.consumptions.transportation.carbonEmissions,
          ),
          transportationEnergy: n(
            data.consumptions.transportation.energyExpended,
          ),
          electricityEmissions: n(
            data.consumptions.electricity.carbonEmissions,
          ),
          electricityEnergy: n(data.consumptions.electricity.energyExpended),
          heatingEmissions: n(data.consumptions.heating.carbonEmissions),
          heatingEnergy: n(data.consumptions.heating.energyExpended),
          unit,
        })}
        {data.byOrigin && (
          <>
            {" "}
            {t("dashboard.autoReport.reportSnippets.consumptionOrigin", {
              manualCount: n(data.byOrigin.manual),
              recurringCount: n(data.byOrigin.recurring),
              pvInvestmentCount: n(data.byOrigin.pvInvestment),
            })}
          </>
        )}
        {data.activity && (
          <>
            {" "}
            {/* Numbers, not strings, for the plural forms */}
            {t("dashboard.autoReport.reportSnippets.activity", {
              activeLast28Days: data.activity.activeLast28Days,
              activePrevious28Days: data.activity.activePrevious28Days,
              withActiveRecurringRule: data.activity.withActiveRecurringRule,
            })}
          </>
        )}
      </Text>
    );
  };

  const showPerCountry = !isAllCountries && sortedCountryIDs.length > 1;

  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="report" className="border-b-0">
        <AccordionTrigger className="py-0 text-left hover:no-underline">
          <Heading as="h2">{t("dashboard.autoReport.title")}</Heading>
        </AccordionTrigger>
        <AccordionContent className="mx-auto flex max-w-3xl flex-col gap-4 pt-6">
          {report(
            sortedCountryIDs,
            isAllCountries
              ? t("dashboard.autoReport.allCountries")
              : joinCountries(sortedCountryIDs),
          )}
          {showPerCountry &&
            sortedCountryIDs.map((countryID) => (
              <section key={countryID} className="flex flex-col gap-1">
                <Heading as="h3" size="3">
                  {countryName(countryID)}
                </Heading>
                {report([countryID], countryName(countryID, true))}
              </section>
            ))}
          <NegativeValuesHint categories={categories} />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
};

export { AutoReport };
