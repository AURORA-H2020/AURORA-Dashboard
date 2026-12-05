"use client";

import { CalendarIcon, GitCompareArrows, Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { ReactNode, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { usePathname, useRouter } from "@/i18n/routing";
import {
  CompareSelection,
  compareSelectionToParam,
  DEFAULT_COMPARE_DAYS,
  dateToDay,
  dayToDate,
  dayToTarget,
  findNearestSnapshot,
  isApproximateMatch,
  PROJECT_END_DATE,
  SnapshotFile,
  snapshotDateFormat,
  snapshotDay,
} from "@/lib/snapshots";
import { cn } from "@/lib/utilities";
import { SnapshotComparison } from "@/models/dashboard-data";

/**
 * Updates the snapshot query parameters (`file`, `compare`) and keeps the
 * others. The page loads the snapshots on the server.
 */
const useSnapshotNavigation = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const navigate = (updates: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    });
  };

  return { navigate, isPending };
};

const PendingIcon = ({
  isPending,
  icon,
}: {
  isPending: boolean;
  icon: ReactNode;
}): ReactNode =>
  isPending ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : icon;

/**
 * Shows the date of the selected snapshot and lets users pick another day.
 * Days without a snapshot use the nearest one.
 */
const SnapshotPicker = ({
  snapshots,
  currentDate,
}: {
  snapshots: SnapshotFile[];
  currentDate: number;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();
  const { navigate, isPending } = useSnapshotNavigation();
  const [open, setOpen] = useState(false);

  const first = snapshots[0];
  const latest = snapshots[snapshots.length - 1];
  const selectedDay = dayToDate(snapshotDay(currentDate));

  const selectFile = (snapshot: SnapshotFile | undefined) => {
    if (!snapshot) return;
    setOpen(false);
    navigate({
      file: snapshot.file === latest?.file ? undefined : snapshot.file,
    });
  };

  const handleSelect = (date: Date | undefined) => {
    const target = date ? dayToTarget(dateToDay(date)) : undefined;
    if (target === undefined) return;
    selectFile(findNearestSnapshot(snapshots, target));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="justify-start gap-2 font-normal">
          <PendingIcon
            isPending={isPending}
            icon={<CalendarIcon className="h-4 w-4 shrink-0 opacity-70" />}
          />
          {t("dashboard.snapshots.dataAsOf", {
            date: format.dateTime(new Date(currentDate), snapshotDateFormat),
          })}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="single"
          selected={selectedDay}
          defaultMonth={selectedDay}
          onSelect={handleSelect}
          fromDate={first ? dayToDate(snapshotDay(first.date)) : undefined}
          toDate={latest ? dayToDate(snapshotDay(latest.date)) : undefined}
          initialFocus
        />
        <div className="flex flex-col gap-2 border-t p-3">
          <p className="max-w-64 text-xs text-muted-foreground">
            {t("dashboard.snapshots.nearestHint")}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => selectFile(latest)}
            disabled={latest?.date === currentDate}
          >
            {t("dashboard.snapshots.showLatest")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};

/**
 * Lets users choose the snapshot that "change since" compares with: 28 days
 * before the selected snapshot (default), the project end, or any day.
 * The choice is stored in `?compare=`, so links can be shared.
 */
const ComparePicker = ({
  snapshots,
  currentDate,
  selection,
  comparison,
}: {
  snapshots: SnapshotFile[];
  currentDate: number;
  selection: CompareSelection;
  comparison: SnapshotComparison;
}): ReactNode => {
  const t = useTranslations();
  const format = useFormatter();
  const { navigate, isPending } = useSnapshotNavigation();
  const [open, setOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(selection.mode === "date");

  const formatDate = (date: number | Date) =>
    format.dateTime(new Date(date), snapshotDateFormat);

  const select = (next: CompareSelection) => {
    setOpen(false);
    navigate({ compare: compareSelectionToParam(next) });
  };

  const first = snapshots[0];
  const latest = snapshots[snapshots.length - 1];
  const selectedDay =
    comparison.status === "ok"
      ? dayToDate(snapshotDay(comparison.date))
      : undefined;

  const triggerLabel =
    comparison.status === "ok"
      ? t("dashboard.compare.trigger", { date: formatDate(comparison.date) })
      : t("dashboard.compare.triggerNone");

  let status: string | undefined;
  if (comparison.status === "ok") {
    if (isApproximateMatch(comparison.date, comparison.target)) {
      status = t("dashboard.compare.nearestUsed", {
        date: formatDate(comparison.date),
      });
    }
  } else if (comparison.status === "noEarlierSnapshot") {
    status = t("dashboard.compare.noEarlierSnapshot");
  } else if (comparison.status === "sameSnapshot") {
    status = t("dashboard.compare.sameSnapshot");
  } else {
    status = t("dashboard.compare.unavailable");
  }

  const options: {
    key: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      key: "28d",
      label: t("dashboard.compare.daysEarlier", {
        days: DEFAULT_COMPARE_DAYS,
      }),
      active: selection.mode === "28d",
      onClick: () => select({ mode: "28d" }),
    },
    {
      key: "project-end",
      label: t("dashboard.compare.projectEnd", {
        date: formatDate(PROJECT_END_DATE),
      }),
      active: selection.mode === "project-end",
      onClick: () => select({ mode: "project-end" }),
    },
    {
      key: "date",
      label: t("dashboard.compare.chooseDate"),
      active: selection.mode === "date",
      onClick: () => setShowCalendar(true),
    },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="justify-start gap-2 font-normal">
          <PendingIcon
            isPending={isPending}
            icon={<GitCompareArrows className="h-4 w-4 shrink-0 opacity-70" />}
          />
          {triggerLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto max-w-[calc(100vw-2rem)] p-0"
        align="end"
      >
        <div className="flex flex-col p-1" role="radiogroup">
          {options.map((option) => (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={option.active}
              onClick={option.onClick}
              className={cn(
                "flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent",
                option.active && "font-medium",
              )}
            >
              <span
                className={cn(
                  "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-primary",
                )}
              >
                {option.active && (
                  <span className="h-2 w-2 rounded-full bg-primary" />
                )}
              </span>
              {option.label}
            </button>
          ))}
        </div>
        {showCalendar && (
          <Calendar
            className="border-t"
            mode="single"
            selected={selection.mode === "date" ? selectedDay : undefined}
            defaultMonth={selectedDay ?? dayToDate(snapshotDay(currentDate))}
            onSelect={(date) => {
              if (date) select({ mode: "date", day: dateToDay(date) });
            }}
            fromDate={first ? dayToDate(snapshotDay(first.date)) : undefined}
            toDate={latest ? dayToDate(snapshotDay(latest.date)) : undefined}
          />
        )}
        {status && (
          <p className="max-w-72 border-t p-3 text-xs text-muted-foreground">
            {status}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
};

export { ComparePicker, SnapshotPicker };
