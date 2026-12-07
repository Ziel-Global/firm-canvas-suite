import { ar } from "./ar";
import { en, type TranslationKey } from "./en";

export type Locale = "en" | "ar";
export type { TranslationKey };

export const LOCALES: Locale[] = ["en", "ar"];

export const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  en,
  ar,
};

export const localeTag: Record<Locale, string> = {
  en: "en",
  ar: "ar",
};

export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const template = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) =>
    params[name] != null ? String(params[name]) : `{${name}}`,
  );
}
