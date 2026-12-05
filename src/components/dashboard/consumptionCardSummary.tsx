import { useFormatter, useTranslations } from "next-intl";
import { ReactNode } from "react";
import {
  ChangeReference,
  ChangeSince,
} from "@/components/dashboard/changeSince";
import { consumptionMapping } from "@/lib/constants/consumption-constants";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";

/**
 * Lists the number of consumptions per category, largest first, each with
 * its change since the comparison snapshot.
 */
const ConsumptionCardSummary = ({
  current,
  previous,
  reference,
}: {
  current: Record<ConsumptionCategory, number>;
  previous: Record<ConsumptionCategory, number> | undefined;
  reference: ChangeReference | undefined;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();

  const rows = [...consumptionMapping].sort(
    (a, b) => current[b.category] - current[a.category],
  );

  return (
    <ul className="divide-y border-t">
      {rows.map(({ category, icon: Icon, label, colorPrimary }) => (
        <li
          key={category}
          className="flex items-center gap-3 py-2 text-sm first:pt-3 last:pb-0"
        >
          <Icon className="h-4 w-4 shrink-0" color={colorPrimary} />
          <span className="flex-1">{t(label)}</span>
          <span className="font-medium tabular-nums">
            {format.number(current[category])}
          </span>
          {reference && (
            <ChangeSince
              compact
              className="w-20 text-right"
              current={current[category]}
              previous={previous?.[category]}
              reference={reference}
            />
          )}
        </li>
      ))}
    </ul>
  );
};

export { ConsumptionCardSummary };
