"use client";

import { CalendarIcon, GitCompareArrows, Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  KeyboardEvent,
  ReactNode,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { usePathname, useRouter } from "@/i18n/routing";
import { getDateFnsLocale } from "@/lib/dateLocale";
import {
  CompareMode,
  CompareSelection,
  compareSelectionToParam,
  DEFAULT_COMPARE_DAYS,
  dateToDay,
  dayToDate,
  findNearestSnapshot,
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
    // Keep the commas of `?countries=` readable in shared links
    const query = params.toString().replace(/%2C/gi, ",");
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

/** Trigger button whose label may wrap on narrow screens. */
const triggerClassName =
  "h-auto min-h-10 justify-start gap-2 whitespace-normal py-2 text-left font-normal";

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
  const locale = useLocale();
  const { navigate, isPending } = useSnapshotNavigation();
  const [open, setOpen] = useState(false);

  const first = snapshots[0];
  const latest = snapshots[snapshots.length - 1];
  const currentDay = snapshotDay(currentDate);
  const selectedDay = dayToDate(currentDay);

  const selectFile = (snapshot: SnapshotFile | undefined) => {
    if (!snapshot) return;
    setOpen(false);
    navigate({
      file: snapshot.file === latest?.file ? undefined : snapshot.file,
    });
  };

  const handleSelect = (date: Date | undefined) => {
    if (date) selectFile(findNearestSnapshot(snapshots, dateToDay(date)));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={triggerClassName}>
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
          locale={getDateFnsLocale(locale)}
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
            disabled={!latest || snapshotDay(latest.date) === currentDay}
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
 *
 * The presets are a radio group: arrow keys move between them, Enter, Space
 * or a click applies one (each change loads the page again, so arrow keys do
 * not apply it right away).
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
  const locale = useLocale();
  const { navigate, isPending } = useSnapshotNavigation();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<CompareMode>(selection.mode);
  const radioRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const groupLabelId = useId();

  const formatDate = (date: number | Date) =>
    format.dateTime(new Date(date), snapshotDateFormat);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setChecked(selection.mode);
  };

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
    if (snapshotDay(comparison.date) !== comparison.requestedDay) {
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

  const options: { mode: CompareMode; label: string; apply: () => void }[] = [
    {
      mode: "28d",
      label: t("dashboard.compare.daysEarlier", { days: DEFAULT_COMPARE_DAYS }),
      apply: () => select({ mode: "28d" }),
    },
    {
      mode: "project-end",
      label: t("dashboard.compare.projectEnd", {
        date: formatDate(PROJECT_END_DATE),
      }),
      apply: () => select({ mode: "project-end" }),
    },
    {
      mode: "date",
      label: t("dashboard.compare.chooseDate"),
      // The day is picked in the calendar below
      apply: () => setChecked("date"),
    },
  ];

  const handleKeyDown = (event: KeyboardEvent, index: number) => {
    const step =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? 1
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    setChecked(options[next].mode);
    radioRefs.current[next]?.focus();
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={triggerClassName}>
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
        <p
          id={groupLabelId}
          className="px-3 pt-3 text-xs font-medium text-muted-foreground"
        >
          {t("dashboard.compare.groupLabel")}
        </p>
        <div
          className="flex flex-col p-1"
          role="radiogroup"
          aria-labelledby={groupLabelId}
        >
          {options.map((option, index) => {
            const isChecked = checked === option.mode;
            return (
              <button
                key={option.mode}
                ref={(element) => {
                  radioRefs.current[index] = element;
                }}
                type="button"
                role="radio"
                aria-checked={isChecked}
                tabIndex={isChecked ? 0 : -1}
                onClick={() => {
                  setChecked(option.mode);
                  option.apply();
                }}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={cn(
                  "flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                  isChecked && "font-medium",
                )}
              >
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-primary">
                  {isChecked && (
                    <span className="h-2 w-2 rounded-full bg-primary" />
                  )}
                </span>
                {option.label}
              </button>
            );
          })}
        </div>
        {checked === "date" && (
          <Calendar
            className="border-t"
            mode="single"
            locale={getDateFnsLocale(locale)}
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
