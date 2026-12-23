import { getLocale } from "#i18n/runtime.js";
import type { supportedLocales } from "#lib/const/locales.ts";
import type { TPublicTenant } from "#lib/types/public.ts";
import type { TTenant } from "#lib/types/tenant.ts";

export const removeEmptyTranslations = (object: { [key: string]: string } | undefined) => {
  if (!object) return object;

  // Remove all keys, but only if every value is empty
  const allEmpty = Object.values(object).every((value) => !value);
  if (allEmpty) return {};
  return object;
};

export const getCurrentTranslation = (object: { [key: string]: string } | undefined) => {
  if (!object) return "[No Translation]";

  return object[getLocale()] || Object.values(object)[0];
};

export const getPublicLocale = (tenant: TPublicTenant): string => {
  const locale = getLocale();
  const availableLanguages = tenant.languages;
  if (availableLanguages.includes(locale as unknown as typeof supportedLocales)) {
    return locale;
  }
  return tenant.defaultLanguage as unknown as string;
};

export const getDefaultAppointmentLocale = (tenant: TTenant | null): string => {
  const locale = getLocale();
  if (!tenant) return locale;

  const availableLanguages = tenant.languages;
  if (availableLanguages.includes(locale)) {
    return locale;
  }

  // TODO: Not ideal
  return availableLanguages[0];
};
