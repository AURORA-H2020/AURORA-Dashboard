import { useFormatter, useTranslations } from "next-intl";
import { ReactNode } from "react";
import { snapshotDateFormat } from "@/lib/snapshots";
import { cn } from "@/lib/utilities";

/**
 * The comparison a "change since" refers to: the comparison snapshot's date
 * and whether it is newer than the selected snapshot.
 */
export interface ChangeReference {
  date: number;
  isLater: boolean;
}

/**
 * Shows how a number changed against the comparison snapshot, e.g.
 * "+31 (+1.4%) since 7 November 2026". Works for any count that exists in
 * both snapshots. Renders nothing without a comparison.
 *
 * @param props.compact - Only the absolute change, for table rows.
 * @param props.showPercent - Whether to add the relative change (default),
 *   e.g. not for small counts.
 */
const ChangeSince = ({
  current,
  previous,
  reference,
  compact = false,
  showPercent = true,
  className,
}: {
  current: number;
  previous: number | undefined;
  reference: ChangeReference | undefined;
  compact?: boolean;
  showPercent?: boolean;
  className?: string;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();

  if (!reference || previous === undefined) return null;

  const delta = current - previous;
  const absolute = format.number(delta, { signDisplay: "exceptZero" });
  const percent =
    showPercent && previous > 0
      ? format.number(delta / previous, {
          style: "percent",
          maximumFractionDigits: 1,
          signDisplay: "exceptZero",
        })
      : undefined;
  const date = format.dateTime(new Date(reference.date), snapshotDateFormat);
  const sentence = reference.isLater
    ? t("dashboard.change.comparedWithLater", { date })
    : t("dashboard.change.since", { date });

  if (compact) {
    return (
      <span
        className={cn("tabular-nums text-muted-foreground", className)}
        title={`${absolute}${percent ? ` (${percent})` : ""} ${sentence}`}
      >
        {absolute}
      </span>
    );
  }

  return (
    <p className={cn("text-sm text-muted-foreground", className)}>
      <span className="font-medium tabular-nums text-foreground">
        {absolute}
      </span>
      {percent && <span className="tabular-nums"> ({percent})</span>} {sentence}
    </p>
  );
};

export { ChangeSince };
