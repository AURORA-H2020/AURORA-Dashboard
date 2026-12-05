"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { z } from "zod";

type Translate = (
  _key: string,
  _values?: Record<string, string | number>,
) => string;

/**
 * Builds a zod error map that translates zod's built-in messages.
 * Messages set on a schema or check (e.g. `{ message: t(...) }`) still win,
 * zod only asks this map when none is set.
 *
 * @param {Translate} t - next-intl translate function.
 * @return {z.core.$ZodErrorMap} Error map for z.config({ customError }).
 */
export const createDefaultErrorMap =
  (t: Translate): z.core.$ZodErrorMap =>
  (issue) => {
    const key = (name: string) => `common.validation.${name}`;

    switch (issue.code) {
      case "invalid_type":
        if (issue.input === undefined || issue.input === null) {
          return t(key("required"));
        }
        return t(key(issue.expected === "number" ? "number" : "invalid"));
      case "too_small":
        return t(
          key(issue.origin === "string" ? "tooSmallString" : "tooSmallNumber"),
          { minimum: Number(issue.minimum) },
        );
      case "too_big":
        return t(
          key(issue.origin === "string" ? "tooBigString" : "tooBigNumber"),
          { maximum: Number(issue.maximum) },
        );
      case "invalid_value":
        return t(key("option"));
      case "invalid_format":
        return t(key(issue.format === "email" ? "email" : "invalid"));
      default:
        // other codes (e.g. custom) keep zod's own message
        return undefined;
    }
  };

/**
 * Registers the translated default messages with zod for the current locale.
 * Renders nothing, mount it once inside NextIntlClientProvider.
 *
 * @return {null} Nothing.
 */
export const ZodDefaultMessages = () => {
  const t = useTranslations();

  useEffect(() => {
    z.config({ customError: createDefaultErrorMap(t) });
  }, [t]);

  return null;
};
