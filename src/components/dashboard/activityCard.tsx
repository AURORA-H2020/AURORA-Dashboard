import { Activity, Repeat } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { ReactNode } from "react";
import {
  ChangeReference,
  ChangeSince,
} from "@/components/dashboard/changeSince";
import { InfoHint } from "@/components/dashboard/infoHint";
import { KpiCard } from "@/components/dashboard/kpiCard";
import { ACTIVITY_DATA_SINCE, snapshotDateFormat } from "@/lib/snapshots";
import { ActivityCounts } from "@/models/dashboard-data";

// Fills the space below the users card, next to the taller consumptions card
const cardClassName = "h-auto flex-1";

/**
 * How many accounts used the app themselves: accounts with own (self-entered
 * or edited) consumptions in the last 28 days and the 28 days before, and
 * accounts with an active recurring consumption rule. Small numbers are
 * shown as they are.
 *
 * The active accounts are compared with the previous 28 days (absolute
 * difference), the accounts with a rule with the comparison snapshot.
 *
 * Snapshots before 7 December 2026 lack these counts; the card then says
 * from when they are available. For newer snapshots it says the data is
 * incomplete for the selection. The change since the comparison snapshot is
 * only shown if that snapshot has the counts too. Small numbers make
 * percentages misleading, so only absolute differences are shown.
 *
 * @param props.isBeforeDataSince - Whether the selected snapshot is older
 *   than the first export with these counts.
 */
const ActivityCard = ({
  current,
  previous,
  reference,
  isBeforeDataSince,
}: {
  current: ActivityCounts | undefined;
  previous: ActivityCounts | undefined;
  reference: ChangeReference | undefined;
  isBeforeDataSince: boolean;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();

  if (!current) {
    return (
      <KpiCard
        className={cardClassName}
        title={t("dashboard.activity.title")}
        icon={Activity}
        value={undefined}
        previous={undefined}
        reference={undefined}
      >
        <InfoHint>
          {isBeforeDataSince
            ? t("dashboard.activity.notAvailable", {
                date: format.dateTime(
                  new Date(ACTIVITY_DATA_SINCE),
                  snapshotDateFormat,
                ),
              })
            : t("dashboard.activity.incomplete")}
        </InfoHint>
      </KpiCard>
    );
  }

  const windowChange = current.activeLast28Days - current.activePrevious28Days;

  return (
    <KpiCard
      className={cardClassName}
      title={t("dashboard.activity.title")}
      icon={Activity}
      value={current.activeLast28Days}
      valueLabel={
        <>
          {t("dashboard.activity.activeLast28Days")}
          <span className="block text-muted-foreground">
            {t("dashboard.activity.previous28Days", {
              count: current.activePrevious28Days,
              // Always signed, "±0" when both windows are equal
              change:
                windowChange === 0
                  ? `±${format.number(0)}`
                  : format.number(windowChange, { signDisplay: "always" }),
            })}
          </span>
        </>
      }
      // The previous window is the comparison for this number, so no
      // change since the comparison snapshot here
      previous={undefined}
      reference={undefined}
    >
      <div className="border-t pt-3 text-sm">
        <div className="flex items-center gap-3">
          <Repeat className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            {t("dashboard.activity.withActiveRecurringRule")}
          </span>
          <span className="font-medium tabular-nums">
            {format.number(current.withActiveRecurringRule)}
          </span>
        </div>
        <ChangeSince
          className="mt-1 pl-7"
          showPercent={false}
          current={current.withActiveRecurringRule}
          previous={previous?.withActiveRecurringRule}
          reference={reference}
        />
      </div>
      <InfoHint>{t("dashboard.activity.hint")}</InfoHint>
    </KpiCard>
  );
};

export { ActivityCard };
