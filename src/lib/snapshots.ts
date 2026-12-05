/**
 * Helpers to pick dashboard snapshots (summarised exports) by date.
 *
 * Snapshots are named `summarised-export-<ms>.json`. They were exported daily
 * since the end of 2024 and may later be exported weekly, so every date-based
 * lookup falls back to the nearest available snapshot.
 *
 * All dates are compared as calendar days in Europe/Berlin, the time zone of
 * the export (00:30 Europe/Berlin), so a snapshot belongs to the day it was
 * exported.
 */

import type { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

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
 * First export with activity counts and the split by origin (Monday
 * 7 December 2026, 00:30 Europe/Berlin). Older snapshots lack them.
 */
export const ACTIVITY_DATA_SINCE = Date.UTC(2026, 11, 6, 23, 30);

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
 * in Europe/Berlin (see src/i18n/request.ts), the export's time zone.
 */
export const snapshotDateFormat = {
  year: "numeric",
  month: "long",
  day: "numeric",
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const FILE_PATTERN = /^summarised-export-(\d+)\.json$/;
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const berlinDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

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

/** Returns the Berlin calendar day of a time as YYYY-MM-DD. */
export function snapshotDay(date: number): string {
  // en-CA formats dates as YYYY-MM-DD
  return berlinDayFormat.format(new Date(date));
}

/**
 * Converts YYYY-MM-DD to a day number (days since 1970-01-01), or undefined
 * for invalid days such as 2025-02-30.
 */
export function dayToNumber(day: string): number | undefined {
  const match = day.match(DAY_PATTERN);
  if (!match) return undefined;
  const [year, month, date] = match.slice(1).map(Number);
  const time = Date.UTC(year, month - 1, date);
  const check = new Date(time);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) {
    return undefined;
  }
  return time / DAY_MS;
}

/** Shifts a YYYY-MM-DD day by a number of calendar days. */
export function addDays(day: string, days: number): string {
  const number = dayToNumber(day);
  if (number === undefined) return day;
  return new Date((number + days) * DAY_MS).toISOString().slice(0, 10);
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

/**
 * Returns the snapshot whose Berlin day is closest to the given day, or
 * undefined if there are no candidates. Ties (two snapshots equally far
 * away, or several on one day) go to the earlier snapshot, so a "change
 * since" period is never shortened.
 */
export function findNearestSnapshot(
  snapshots: SnapshotFile[],
  day: string,
): SnapshotFile | undefined {
  const target = dayToNumber(day);
  if (target === undefined) return undefined;

  let nearest: SnapshotFile | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const snapshot of snapshots) {
    const distance = Math.abs(
      (dayToNumber(snapshotDay(snapshot.date)) ?? 0) - target,
    );
    if (
      distance < nearestDistance ||
      (distance === nearestDistance && nearest && snapshot.date < nearest.date)
    ) {
      nearest = snapshot;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Reads the `?compare=` parameter, falling back to the 28-day default. */
export function parseCompareParam(
  value: string | string[] | undefined,
): CompareSelection {
  const param = Array.isArray(value) ? value[0] : value;
  if (param === "project-end") return { mode: "project-end" };
  if (param && dayToNumber(param) !== undefined) {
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
  | { status: "ok"; snapshot: SnapshotFile; requestedDay: string }
  | { status: "noEarlierSnapshot" }
  | { status: "sameSnapshot"; snapshot: SnapshotFile };

/**
 * Picks the comparison snapshot for the selected snapshot.
 *
 * - "28d": the snapshot nearest to 28 Berlin calendar days before the
 *   selected snapshot's day, among the snapshots older than the selected one.
 * - "project-end": the project end snapshot if it exists, otherwise the one
 *   nearest to its day.
 * - "date": the snapshot nearest to the requested day. This may be newer than
 *   the selected snapshot; the dashboard then labels the change accordingly.
 */
export function resolveComparison(
  snapshots: SnapshotFile[],
  selected: SnapshotFile,
  selection: CompareSelection,
): ComparisonResolution {
  const selectedDay = snapshotDay(selected.date);
  let requestedDay: string;
  let snapshot: SnapshotFile | undefined;

  if (selection.mode === "project-end") {
    requestedDay = snapshotDay(PROJECT_END_DATE);
    snapshot =
      snapshots.find((e) => e.file === PROJECT_END_FILE) ??
      findNearestSnapshot(snapshots, requestedDay);
  } else if (selection.mode === "date" && selection.day) {
    requestedDay = selection.day;
    snapshot = findNearestSnapshot(snapshots, requestedDay);
  } else {
    requestedDay = addDays(selectedDay, -DEFAULT_COMPARE_DAYS);
    snapshot = findNearestSnapshot(
      snapshots.filter((e) => e.date < selected.date),
      requestedDay,
    );
  }

  if (!snapshot) return { status: "noEarlierSnapshot" };
  if (snapshot.file === selected.file) {
    return { status: "sameSnapshot", snapshot };
  }
  return { status: "ok", snapshot, requestedDay };
}

/**
 * Checks a downloaded snapshot and fills in what older or partial snapshots
 * may lack. Returns undefined for anything that is not a snapshot, such as
 * an error response, so it is never used as data.
 *
 * @param fallbackDate - Used if the payload has no valid date, usually the
 *   time from the file name.
 */
export function parseSnapshotPayload(
  payload: unknown,
  fallbackDate: number,
): GlobalSummary | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const data = payload as Partial<GlobalSummary>;
  if (!Array.isArray(data.countries)) return undefined;

  const date =
    typeof data.date === "number" && Number.isFinite(data.date) && data.date > 0
      ? data.date
      : fallbackDate;

  return {
    ...data,
    date,
    daysPeriod: data.daysPeriod ?? 1,
    countries: data.countries.filter(
      (country) => country && typeof country.countryID === "string",
    ),
  } as GlobalSummary;
}
