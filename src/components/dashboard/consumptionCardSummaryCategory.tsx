import { useFormatter, useTranslations } from "next-intl";
import { ReactNode } from "react";
import { BarList } from "@/components/charts/categoryCharts";
import { getConsumptionAttributes } from "@/lib/utilities";
import { MetaData } from "@/models/dashboard-data";
import { ConsumptionCategory } from "@/models/firestore/consumption/consumption-category";

/**
 * Lists the consumptions of one category by source (e.g. car, bus), largest
 * first, leaving out sources without consumptions.
 */
const ConsumptionCardSummaryCategory = ({
  metaData,
  category,
}: {
  metaData: MetaData;
  category: ConsumptionCategory;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();

  const counts = new Map<string, number>();
  for (const country of metaData) {
    for (const source of country.consumptions[category]?.sources ?? []) {
      counts.set(
        source.source,
        (counts.get(source.source) ?? 0) + source.count,
      );
    }
  }

  const color = getConsumptionAttributes(category)?.colorPrimary;
  const data = Array.from(counts)
    .filter(([, count]) => count > 0)
    .map(([source, count]) => ({
      name: t(`category.sources.${source}`),
      value: count,
      color,
    }));

  return (
    <BarList
      className="border-t pt-3"
      data={data}
      valueFormatter={(value) => format.number(value)}
    />
  );
};

export { ConsumptionCardSummaryCategory };
