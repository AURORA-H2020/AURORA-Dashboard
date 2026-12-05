import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { ReactNode } from "react";
import { cn } from "@/lib/utilities";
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
    <p
      className={cn(
        "flex items-start gap-2 text-sm text-muted-foreground",
        className,
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      {t("dashboard.hints.negativeValues")}
    </p>
  );
};

export { NegativeValuesHint };
