import { m } from "#i18n/messages.js";
import { getLocale } from "#i18n/runtime.js";
import type { TCalendarSlot } from "#lib/types/calendar.ts";
import {
  CalendarDate,
  getLocalTimeZone,
  parseAbsoluteToLocal,
  toCalendarDateTime,
} from "@internationalized/date";

export const toDisplayDateTime = (
  date: Date,
  opts: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: getLocalTimeZone(),
    timeZoneName: "short",
  },
) => {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const formatter = new Intl.DateTimeFormat(
    getLocale(),
    opts || {
      // TODO: Should be moved outside, in cases where needed
      dateStyle: "short",
      ...(hours !== 0 || minutes !== 0
        ? { timeStyle: "short" }
        : { hour: "2-digit", minute: "2-digit" }),
      timeZone: getLocalTimeZone(),
      timeZoneName: "short",
    },
  );
  return formatter.format(date);
};

export const calendarItemToDate = (item: TCalendarSlot) => {
  if (item.start.includes("T")) {
    const parsedDate = new Date(item.start);
    if (!Number.isNaN(parsedDate.getTime())) {
      const [year, month, day] = item.date.split("-").map(Number);

      // Get standard (non-DST) offset from a winter date
      const jan = new Date(year, 0, 1);
      const standardOffsetMs = jan.getTimezoneOffset() * 60 * 1000;

      // Build a UTC date and apply the standard offset
      const utc = Date.UTC(
        year,
        month - 1,
        day,
        parsedDate.getUTCHours(),
        parsedDate.getUTCMinutes(),
        0,
        0,
      );
      return new Date(utc - standardOffsetMs);
    }
  }

  throw new Error(`Unable to parse date from calendar item: ${item.start}`);
};

export const toInputDateTime = (dateStr: string) => {
  return toCalendarDateTime(parseAbsoluteToLocal(dateStr));
};

export const getDefaultStartTime = () => {
  const date = new Date();
  date.setHours(7);
  date.setMinutes(0);
  date.setSeconds(0);
  date.setMilliseconds(0);
  return date.toISOString();
};

export const getDefaultEndTime = () => {
  const date = new Date();
  date.setHours(17);
  date.setMinutes(0);
  date.setSeconds(0);
  date.setMilliseconds(0);
  return date.toISOString();
};

/*

    Date and Time processing
    See datetime.md for reference

*/

export const timeLocalWithoutOffsetToUTC = (localTime: string) => {
  const [hours, minutes, seconds] = localTime.split(":").map(Number);

  // Get the standard (non-DST) offset by checking a date in winter
  const jan = new Date(new Date().getFullYear(), 0, 1); // January 1st
  const standardOffsetMs = jan.getTimezoneOffset() * 60 * 1000;

  const now = new Date();
  now.setHours(hours, minutes, seconds, 0);

  // Remove the current offset and apply the standard one instead
  const utc = new Date(now.getTime() - now.getTimezoneOffset() * 60 * 1000 + standardOffsetMs);

  const utcHours = String(utc.getUTCHours()).padStart(2, "0");
  const utcMinutes = String(utc.getUTCMinutes()).padStart(2, "0");
  const utcSeconds = String(utc.getUTCSeconds()).padStart(2, "0");

  return `${utcHours}:${utcMinutes}:${utcSeconds}`;
};

export function timeUTCToLocalWithoutOffset(utcTime: string): string {
  const [hours, minutes, seconds] = utcTime.split(":").map(Number);

  // Standard (non-DST) offset
  const jan = new Date(new Date().getFullYear(), 0, 1);
  const standardOffsetMs = jan.getTimezoneOffset() * 60 * 1000;

  const now = new Date();
  now.setUTCHours(hours, minutes, seconds, 0);

  // Remove the standard offset, then re-apply the current one
  const local = new Date(now.getTime() + now.getTimezoneOffset() * 60 * 1000 - standardOffsetMs);

  const localHours = String(local.getHours()).padStart(2, "0");
  const localMinutes = String(local.getMinutes()).padStart(2, "0");
  const localSeconds = String(local.getSeconds()).padStart(2, "0");

  return `${localHours}:${localMinutes}:${localSeconds}`;
}

export const timeLocalToUTC = (localTime: string, date?: Date) => {
  const [hours, minutes, seconds] = localTime.split(":").map(Number);

  // Use the provided date (to get the correct DST offset for that day),
  // or fall back to today
  const target = date ? new Date(date) : new Date();
  target.setHours(hours, minutes, seconds, 0);

  const utcHours = String(target.getUTCHours()).padStart(2, "0");
  const utcMinutes = String(target.getUTCMinutes()).padStart(2, "0");
  const utcSeconds = String(target.getUTCSeconds()).padStart(2, "0");

  return `${utcHours}:${utcMinutes}:${utcSeconds}`;
};

export const timeUTCToLocal = (utcTime: string, date?: Date) => {
  const [hours, minutes, seconds] = utcTime.split(":").map(Number);

  const target = date ? new Date(date) : new Date();
  target.setUTCHours(hours, minutes, seconds, 0);

  const localHours = String(target.getHours()).padStart(2, "0");
  const localMinutes = String(target.getMinutes()).padStart(2, "0");
  const localSeconds = String(target.getSeconds()).padStart(2, "0");

  return `${localHours}:${localMinutes}:${localSeconds}`;
};

export const utcToLocalWithoutDST = (utcDate: Date): Date => {
  const jan = new Date(utcDate.getFullYear(), 0, 1);
  const standardOffsetMs = jan.getTimezoneOffset() * 60 * 1000;
  const currentOffsetMs = utcDate.getTimezoneOffset() * 60 * 1000;

  return new Date(utcDate.getTime() - standardOffsetMs + currentOffsetMs);
};

export const localToUTCWithoutDST = (localDate: Date): Date => {
  const jan = new Date(localDate.getFullYear(), 0, 1);
  const standardOffsetMs = jan.getTimezoneOffset() * 60 * 1000;
  const currentOffsetMs = localDate.getTimezoneOffset() * 60 * 1000;

  return new Date(localDate.getTime() + standardOffsetMs - currentOffsetMs);
};

export const localToUTC = (localDate: Date): Date => {
  const currentOffsetMs = localDate.getTimezoneOffset() * 60 * 1000;
  return new Date(localDate.getTime() + currentOffsetMs);
};

export const utcToLocal = (utcDate: Date): Date => {
  const currentOffsetMs = utcDate.getTimezoneOffset() * 60 * 1000;
  return new Date(utcDate.getTime() - currentOffsetMs);
};

const sundayStartLocales = new Set([
  "en-US",
  "en-CA",
  "ja",
  "ja-JP",
  "ko",
  "ko-KR",
  "zh",
  "zh-TW",
  "zh-CN",
  "he",
  "he-IL",
  "ar-SA",
  "th",
  "th-TH",
  "pt-BR",
]);

const saturdayStartLocales = new Set([
  "ar",
  "ar-AE",
  "ar-EG",
  "ar-BH",
  "ar-DZ",
  "ar-IQ",
  "ar-JO",
  "ar-KW",
  "ar-LY",
  "ar-MA",
  "ar-OM",
  "ar-QA",
  "ar-SY",
  "ar-YE",
  "fa",
  "fa-IR",
]);

export const getWeekStartsOn = (): 0 | 1 | 2 | 3 | 4 | 5 | 6 => {
  const locale = navigator.language;
  if (saturdayStartLocales.has(locale)) return 6;
  if (sundayStartLocales.has(locale)) return 0;
  return 1;
};

export const getWeekDays = (day: CalendarDate, skipWeekend = false): CalendarDate[] => {
  const jsDay = day.toDate("UTC").getDay();
  const weekStartsOn = getWeekStartsOn();
  let offset = jsDay - weekStartsOn;
  if (offset < 0) offset += 7;

  const weekStart = day.subtract({ days: offset });
  const days = Array.from({ length: 7 }, (_, i) => weekStart.add({ days: i }));

  if (skipWeekend) {
    return days.filter((d) => {
      const dow = d.toDate("UTC").getDay();
      return dow !== 0 && dow !== 6;
    });
  }

  return days;
};

export const toWeekdaysLabel = (bitmap: number | undefined | null) => {
  if (!bitmap) return m["components.slotTemplate.empty_weekdays"]();

  switch (bitmap) {
    case 0:
      return m["components.slotTemplate.empty_weekdays"]();
    case 127:
      return `${weekdays[0].short}-${weekdays[6].short}`;
    case 63:
      return `${weekdays[0].short}-${weekdays[5].short}`;
    case 31:
      return `${weekdays[0].short}-${weekdays[4].short}`;
    case 15:
      return `${weekdays[0].short}-${weekdays[3].short}`;
    case 7:
      return `${weekdays[0].short}-${weekdays[2].short}`;
    case 3:
      return `${weekdays[0].short}-${weekdays[1].short}`;
    default:
      return weekdays
        .filter(({ bit }) => (bitmap & bit) === bit)
        .map(({ short }) => `${short}`)
        .join(", ");
  }
};

export const weekdays = [
  {
    day: m["components.slotTemplate.weekdays_long.monday"](),
    short: m["components.slotTemplate.weekdays_short.monday"](),
    bit: 1,
  },
  {
    day: m["components.slotTemplate.weekdays_long.tuesday"](),
    short: m["components.slotTemplate.weekdays_short.tuesday"](),
    bit: 2,
  },
  {
    day: m["components.slotTemplate.weekdays_long.wednesday"](),
    short: m["components.slotTemplate.weekdays_short.wednesday"](),
    bit: 4,
  },
  {
    day: m["components.slotTemplate.weekdays_long.thursday"](),
    short: m["components.slotTemplate.weekdays_short.thursday"](),
    bit: 8,
  },
  {
    day: m["components.slotTemplate.weekdays_long.friday"](),
    short: m["components.slotTemplate.weekdays_short.friday"](),
    bit: 16,
  },
  {
    day: m["components.slotTemplate.weekdays_long.saturday"](),
    short: m["components.slotTemplate.weekdays_short.saturday"](),
    bit: 32,
  },
  {
    day: m["components.slotTemplate.weekdays_long.sunday"](),
    short: m["components.slotTemplate.weekdays_short.sunday"](),
    bit: 64,
  },
];

export const isToAfterFrom = (from: string | undefined | null, to: string | undefined | null) => {
  if (from && to) {
    const fromDate = new Date(`1970-01-01T${from}Z`);
    const toDate = new Date(`1970-01-01T${to}Z`);

    if (fromDate < toDate) {
      return true;
    }

    return false;
  }
  return false;
};

export const isToday = (date: Date) => {
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
};

export const isInThePast = (date: Date) => {
  const today = new Date();
  return date.getTime() < today.getTime();
};
