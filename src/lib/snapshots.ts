/**
 * Helpers to pick dashboard snapshots (summarised exports) by date.
 *
 * Snapshots are named `summarised-export-<ms>.json`. They were exported daily
 * from 31 December 2024 and may later be exported weekly, so every date-based
 * lookup falls back to the nearest available snapshot.
 */

export interface SnapshotFile {
  file: string;
  date: number;
}

/** Days between the selected snapshot and the default comparison. */
export const DEFAULT_COMPARE_DAYS = 28;

/** Snapshot taken at the end of the AURORA project (30 November 2025). */
export const PROJECT_END_FILE = "summarised-export-1764459156892.json";
export const PROJECT_END_DATE = 1764459156892;

/**
 * How the comparison snapshot is chosen, as stored in `?compare=`:
 * - "28d" (default, also when the parameter is missing or invalid)
 * - "project-end"
 * - "YYYY-MM-DD" for a free date
 */
export type CompareMode = "28d" | "project-end" | "date";

export interface CompareSelection {
  mode: CompareMode;
  /** The requested day as YYYY-MM-DD, only for mode "date". */
  day?: string;
}

/**
 * Date format for snapshot dates, e.g. "30 November 2025". next-intl formats
 * in Europe/Berlin (see src/i18n/request.ts), the export's time zone, so a
 * snapshot shows the day it was exported.
 */
export const snapshotDateFormat = {
  year: "numeric",
  month: "long",
  day: "numeric",
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const FILE_PATTERN = /^summarised-export-(\d+)\.json$/;
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses snapshot file names and returns them sorted by date, skipping names
 * that do not match the pattern.
 */
export function parseSnapshotFiles(files: string[]): SnapshotFile[] {
  return files
    .map((file) => {
      const match = file.match(FILE_PATTERN);
      return match ? { file, date: Number(match[1]) } : undefined;
    })
    .filter((snapshot): snapshot is SnapshotFile => snapshot !== undefined)
    .sort((a, b) => a.date - b.date);
}

/**
 * Returns the snapshot closest to the target time, or undefined if there are
 * no candidates. On a tie the earlier snapshot wins.
 */
export function findNearestSnapshot(
  snapshots: SnapshotFile[],
  target: number,
): SnapshotFile | undefined {
  let nearest: SnapshotFile | undefined;
  for (const snapshot of snapshots) {
    if (
      !nearest ||
      Math.abs(snapshot.date - target) < Math.abs(nearest.date - target)
    ) {
      nearest = snapshot;
    }
  }
  return nearest;
}

/**
 * Converts a YYYY-MM-DD day to a target time for the snapshot lookup.
 *
 * Exports run at 00:30 Europe/Berlin, which is shortly before midnight UTC of
 * the same calendar day, so UTC midnight of the day is closest to the export
 * of that day.
 */
export function dayToTarget(day: string): number | undefined {
  const match = day.match(DAY_PATTERN);
  if (!match) return undefined;
  const [year, month, date] = match.slice(1).map(Number);
  const target = Date.UTC(year, month - 1, date);
  const check = new Date(target);
  // Reject days that do not exist, e.g. 2025-02-30
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) {
    return undefined;
  }
  return target;
}

/** Returns the day of a snapshot as YYYY-MM-DD in the export's time zone. */
export function snapshotDay(date: number): string {
  // en-CA formats dates as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
}

/** Converts YYYY-MM-DD to a local date at midnight, for date pickers. */
export function dayToDate(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/** Formats a local calendar date (as returned by date pickers) as YYYY-MM-DD. */
export function dateToDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Reads the `?compare=` parameter, falling back to the 28-day default. */
export function parseCompareParam(
  value: string | string[] | undefined,
): CompareSelection {
  const param = Array.isArray(value) ? value[0] : value;
  if (param === "project-end") return { mode: "project-end" };
  if (param && dayToTarget(param) !== undefined) {
    return { mode: "date", day: param };
  }
  return { mode: "28d" };
}

/** Writes a comparison selection back to its `?compare=` value. */
export function compareSelectionToParam(
  selection: CompareSelection,
): string | undefined {
  if (selection.mode === "project-end") return "project-end";
  if (selection.mode === "date" && selection.day) return selection.day;
  return undefined;
}

export type ComparisonResolution =
  | { status: "ok"; snapshot: SnapshotFile; target: number }
  | { status: "noEarlierSnapshot" }
  | { status: "sameSnapshot"; snapshot: SnapshotFile };

/**
 * Picks the comparison snapshot for the selected snapshot.
 *
 * - "28d": nearest snapshot to the selected date minus 28 days, among the
 *   snapshots older than the selected one.
 * - "project-end": the project end snapshot, or the nearest one to it.
 * - "date": the nearest snapshot to the requested day. This may be newer than
 *   the selected snapshot; the dashboard then labels the change accordingly.
 */
export function resolveComparison(
  snapshots: SnapshotFile[],
  selected: SnapshotFile,
  selection: CompareSelection,
): ComparisonResolution {
  let target: number;
  let candidates = snapshots;

  if (selection.mode === "project-end") {
    target = PROJECT_END_DATE;
  } else if (selection.mode === "date" && selection.day) {
    target = dayToTarget(selection.day) ?? selected.date;
  } else {
    target = selected.date - DEFAULT_COMPARE_DAYS * DAY_MS;
    candidates = snapshots.filter((snapshot) => snapshot.date < selected.date);
  }

  const snapshot = findNearestSnapshot(candidates, target);
  if (!snapshot) return { status: "noEarlierSnapshot" };
  if (snapshot.file === selected.file) {
    return { status: "sameSnapshot", snapshot };
  }
  return { status: "ok", snapshot, target };
}

/**
 * Whether the comparison snapshot is more than half a day away from the
 * requested time, so the dashboard should say that the nearest one was used.
 */
export function isApproximateMatch(snapshotDate: number, target: number) {
  return Math.abs(snapshotDate - target) > DAY_MS / 2;
}
