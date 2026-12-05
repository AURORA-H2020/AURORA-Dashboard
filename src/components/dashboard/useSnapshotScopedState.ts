import { useState } from "react";

/**
 * State that belongs to one snapshot: a value set for one snapshot falls
 * back to the default once another snapshot is selected, so defaults that
 * depend on the snapshot date (e.g. its year) stay correct.
 *
 * @param snapshotDate - The selected snapshot's date.
 * @param defaultValue - The value to use until one is set for this snapshot.
 * @param isValid - Optional check; an invalid stored value uses the default.
 */
export function useSnapshotScopedState<T>(
  snapshotDate: number,
  defaultValue: T,
  isValid: (value: T) => boolean = () => true,
): [T, (value: T) => void] {
  const [stored, setStored] = useState<{ date: number; value: T } | null>(null);

  const value =
    stored && stored.date === snapshotDate && isValid(stored.value)
      ? stored.value
      : defaultValue;

  return [value, (next: T) => setStored({ date: snapshotDate, value: next })];
}
