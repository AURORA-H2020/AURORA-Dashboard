import type { Locale } from "date-fns";
import { da, de, enGB, es, pt, sl } from "date-fns/locale";

const dateFnsLocales: Record<string, Locale> = {
  "en-GB": enGB,
  "da-DK": da,
  "de-DE": de,
  "es-ES": es,
  "pt-PT": pt,
  "sl-SI": sl,
};

/** Returns the date-fns locale (for date pickers) of a next-intl locale. */
export function getDateFnsLocale(locale: string): Locale {
  return dateFnsLocales[locale] ?? enGB;
}
