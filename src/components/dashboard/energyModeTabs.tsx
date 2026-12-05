import { useTranslations } from "next-intl";
import { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EnergyMode } from "@/models/dashboard-data";

/**
 * Switches a chart between CO₂ emissions and energy usage.
 */
const EnergyModeTabs = ({
  value,
  onChange,
}: {
  value: EnergyMode;
  onChange: (value: EnergyMode) => void;
}): ReactNode => {
  const t = useTranslations();

  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as EnergyMode)}>
      <div className="overflow-x-auto">
        <TabsList className="w-full">
          <TabsTrigger value="carbon" className="w-full">
            {t.rich("common.co2emission", {
              sub: (chunks) => <sub className="mr-1">{chunks}</sub>,
            })}
          </TabsTrigger>
          <TabsTrigger value="energy" className="w-full">
            {t("common.energyUsage")}
          </TabsTrigger>
        </TabsList>
      </div>
    </Tabs>
  );
};

export { EnergyModeTabs };
