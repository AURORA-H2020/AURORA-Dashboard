import { useTranslations } from "next-intl";
import { ReactNode } from "react";
import { InfoHint } from "@/components/dashboard/infoHint";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";

/**
 * Explains that negative values are credits from solar power (own PV system
 * or a PV investment). Only electricity can be negative, so the hint is only
 * shown when electricity is among the selected categories.
 */
const NegativeValuesHint = ({
  categories,
  className,
}: {
  categories: ConsumptionCategory[];
  className?: string;
}): ReactNode => {
  const t = useTranslations();

  if (!categories.includes("electricity")) return null;

  return (
    <InfoHint className={className}>
      {t("dashboard.hints.negativeValues")}
    </InfoHint>
  );
};

export { NegativeValuesHint };
