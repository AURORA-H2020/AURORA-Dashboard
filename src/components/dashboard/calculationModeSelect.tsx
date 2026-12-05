import { useTranslations } from "next-intl";
import { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utilities";
import { CalculationMode } from "@/models/dashboard-data";

/**
 * Switches a chart between absolute numbers and shares (relative).
 */
const CalculationModeSelect = ({
  value,
  onChange,
  className,
}: {
  value: CalculationMode;
  onChange: (value: CalculationMode) => void;
  className?: string;
}): ReactNode => {
  const t = useTranslations();

  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next as CalculationMode)}
    >
      <SelectTrigger className={cn("w-[180px]", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="absolute">
          {t("dashboard.filter.absolute")}
        </SelectItem>
        <SelectItem value="relative">
          {t("dashboard.filter.relative")}
        </SelectItem>
      </SelectContent>
    </Select>
  );
};

export { CalculationModeSelect };
