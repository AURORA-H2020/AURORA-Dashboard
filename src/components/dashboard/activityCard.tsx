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
 * Snapshots before 7 December 2026 lack these counts; the card then says
 * from when they are available. The change since the comparison snapshot is
 * only shown if that snapshot has them too.
 */
const ActivityCard = ({
  current,
  previous,
  reference,
}: {
  current: ActivityCounts | undefined;
  previous: ActivityCounts | undefined;
  reference: ChangeReference | undefined;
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
          {t("dashboard.activity.notAvailable", {
            date: format.dateTime(
              new Date(ACTIVITY_DATA_SINCE),
              snapshotDateFormat,
            ),
          })}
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
              count: format.number(current.activePrevious28Days),
              change: format.number(windowChange, {
                signDisplay: "exceptZero",
              }),
            })}
          </span>
        </>
      }
      previous={previous?.activeLast28Days}
      reference={reference}
    >
      <ul className="border-t">
        <li className="flex items-center gap-3 pt-3 text-sm">
          <Repeat className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            {t("dashboard.activity.withActiveRecurringRule")}
          </span>
          <span className="font-medium tabular-nums">
            {format.number(current.withActiveRecurringRule)}
          </span>
          {reference && previous && (
            <ChangeSince
              compact
              className="w-20 text-right"
              current={current.withActiveRecurringRule}
              previous={previous.withActiveRecurringRule}
              reference={reference}
            />
          )}
        </li>
      </ul>
      <InfoHint>{t("dashboard.activity.hint")}</InfoHint>
    </KpiCard>
  );
};

export { ActivityCard };
