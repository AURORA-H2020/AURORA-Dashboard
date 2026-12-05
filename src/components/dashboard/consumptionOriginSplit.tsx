import { useFormatter, useTranslations } from "next-intl";
import { ReactNode } from "react";
import { InfoHint } from "@/components/dashboard/infoHint";
import { ACTIVITY_DATA_SINCE, snapshotDateFormat } from "@/lib/snapshots";
import { ConsumptionOrigin, OriginCounts } from "@/models/dashboard-data";

const originRows: {
  origin: ConsumptionOrigin;
  label: string;
  color: string;
}[] = [
  {
    origin: "manual",
    label: "dashboard.origin.manual",
    color: "hsl(var(--primary))",
  },
  {
    origin: "recurring",
    label: "dashboard.origin.recurring",
    color: "#94a3b8", // slate-400
  },
  {
    origin: "pvInvestment",
    label: "dashboard.origin.pvInvestment",
    color: "#FDDD09", // electricity
  },
];

/**
 * Splits the consumptions of the selected countries and categories by how
 * they were created, with counts and shares, and the consumptions per
 * account. The per-account figure is only shown together with the split, as
 * on its own it reads like app usage, while most consumptions are created
 * automatically.
 *
 * @param props.byOrigin - The split, summed over the selection, or
 *   undefined if the snapshot lacks it for the selection. A note then says
 *   from when it is available, or that it is incomplete.
 * @param props.userCount - The accounts of the selected countries.
 * @param props.isBeforeDataSince - Whether the selected snapshot is older
 *   than the first export with the split.
 */
const ConsumptionOriginSplit = ({
  byOrigin,
  userCount,
  isBeforeDataSince,
}: {
  byOrigin: OriginCounts | undefined;
  userCount: number;
  isBeforeDataSince: boolean;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();

  if (!byOrigin) {
    return (
      <section className="flex flex-col gap-3 border-t pt-3">
        <h3 className="text-sm font-medium">{t("dashboard.origin.title")}</h3>
        <InfoHint>
          {isBeforeDataSince
            ? t("dashboard.origin.notAvailable", {
                date: format.dateTime(
                  new Date(ACTIVITY_DATA_SINCE),
                  snapshotDateFormat,
                ),
              })
            : t("dashboard.origin.incomplete")}
        </InfoHint>
      </section>
    );
  }

  const total = byOrigin.manual + byOrigin.recurring + byOrigin.pvInvestment;
  const share = (count: number): string => {
    const value = count / total;
    // Tiny non-zero shares would round to 0 %
    if (value > 0 && value < 0.001) {
      return `< ${format.number(0.001, { style: "percent", maximumFractionDigits: 1 })}`;
    }
    return format.number(value, {
      style: "percent",
      maximumFractionDigits: 1,
    });
  };
  const perAccount = (count: number): string =>
    format.number(count / userCount, { maximumFractionDigits: 1 });

  return (
    <section className="flex flex-col gap-3 border-t pt-3">
      <h3 className="text-sm font-medium">{t("dashboard.origin.title")}</h3>
      {total > 0 && (
        <div
          className="flex h-2 overflow-hidden rounded-full bg-muted"
          aria-hidden
        >
          {originRows.map(({ origin, color }) => (
            <div
              key={origin}
              style={{
                width: `${(byOrigin[origin] / total) * 100}%`,
                backgroundColor: color,
              }}
            />
          ))}
        </div>
      )}
      <ul className="flex flex-col gap-1">
        {originRows.map(({ origin, label, color }) => (
          <li key={origin} className="flex items-center gap-3 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="flex-1">{t(label)}</span>
            <span className="font-medium tabular-nums">
              {format.number(byOrigin[origin])}
            </span>
            {total > 0 && (
              <span className="w-16 text-right tabular-nums text-muted-foreground">
                {share(byOrigin[origin])}
              </span>
            )}
          </li>
        ))}
      </ul>
      {userCount > 0 && (
        <p className="text-sm">
          {t("dashboard.origin.perAccount", {
            total: perAccount(total),
            manual: perAccount(byOrigin.manual),
          })}
        </p>
      )}
      <InfoHint>{t("dashboard.origin.hint")}</InfoHint>
    </section>
  );
};

export { ConsumptionOriginSplit };
