import { browser } from "$app/env";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { ROUTES } from "#lib/const/routes.ts";
import type { SelectAppointmentProgress } from "#lib/server/db/tenant-schema.ts";
import type { AppointmentWithKeyShare } from "#lib/server/services/schedule-service.ts";
import { auth } from "#lib/stores/auth.ts";
import { calendarStore } from "#lib/stores/calendar.ts";
import { staffCrypto } from "#lib/stores/staff-crypto.ts";
import type { TCalendar, TCalendarItem } from "#lib/types/calendar.ts";
import type { TChannel } from "#lib/types/channel.ts";
import { serverAppointmentStatusToUiFilterStatus } from "#lib/utils/appointments.ts";
import {
  getWeekStartsOn,
  isInThePast,
  isToday,
  localToUTCWithoutDST,
  timeUTCToLocalWithoutOffset,
} from "#lib/utils/datetime.ts";
import {
  getLocalTimeZone,
  parseAbsolute,
  parseAbsoluteToLocal,
  toCalendarDate,
  type CalendarDate,
} from "@internationalized/date";
import { get } from "svelte/store";
import type { CalendarView } from "../types";

export const CALENDAR_ZOOM_STEPS = [1, 2, 3, 4];

export const fetchCalendar = async (opts: { tenant: string; selectedDate: CalendarDate }) => {
  if (!browser) return;

  const weekStartsOn = getWeekStartsOn();

  const localStartDate = new Date(
    opts.selectedDate.year,
    opts.selectedDate.month - 1,
    1,
    0,
    0,
    0,
    0,
  );
  // Roll back to the start of the week
  while (localStartDate.getDay() !== weekStartsOn) {
    localStartDate.setDate(localStartDate.getDate() - 1);
  }

  const localEndDate = new Date(
    opts.selectedDate.year,
    opts.selectedDate.month,
    0,
    23,
    59,
    59,
    999,
  );
  // Roll forward to the end of the week
  const weekEndDay = (weekStartsOn + 6) % 7;
  while (localEndDate.getDay() !== weekEndDay) {
    localEndDate.setDate(localEndDate.getDate() + 1);
  }

  const params = new URLSearchParams({
    startDate: localStartDate.toISOString(),
    endDate: localEndDate.toISOString(),
    timeZone: getLocalTimeZone().toString(),
  });
  await auth.waitForRefresh();
  const res = await fetch(`/api/tenants/${opts.tenant}/calendar?${params}`, {
    method: "GET",
  });

  if (res.status < 400) {
    try {
      const data = await res.json();
      return data as TCalendar;
    } catch (error) {
      console.error("Unable to parse calendar response", error);
    }
  } else if (res.status === 401) {
    goto(resolve(ROUTES.LOGIN));
  } else {
    console.error("Unable to fetch calendar", res.status, res.statusText);
  }
};

// Convert time string to minutes since midnight
function timeToMinutes(dateTimeStr: string): number {
  if (dateTimeStr.includes("T")) {
    const parsedDate = new Date(dateTimeStr);
    if (!Number.isNaN(parsedDate.getTime())) {
      return (
        parsedDate.getHours() * 60 + parsedDate.getMinutes() + parsedDate.getTimezoneOffset() + 60
      );
    }
  }

  const [hours, minutes] = dateTimeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

export function positionItems(items: TCalendarItem[] | undefined) {
  if (!items) return [];

  // Adjust actual appointments
  const adjustedItems = [...items].map((item) => {
    if (item.appointment) {
      return {
        ...item,
        start: localToUTCWithoutDST(item.appointment.dateTime).toISOString(),
      };
    }
    return item;
  });

  // Sort items by start time
  const sortedItems = [...adjustedItems]
    .sort((a, b) => b.duration - a.duration)
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

  // Calculate layout positions
  const processedItems = sortedItems.map((item) => {
    const startMinutes = timeToMinutes(item.start);
    const endMinutes = startMinutes + item.duration;

    return {
      ...item,
      startMinutes,
      endMinutes,
      totalColumns: 1,
    };
  });

  // Find overlapping groups and assign columns
  for (let i = 0; i < processedItems.length; i++) {
    const currentItem = processedItems[i];
    const overlappingItems = [currentItem];

    // Find all items that overlap with current item's time range
    for (let j = i + 1; j < processedItems.length; j++) {
      const nextItem = processedItems[j];

      // Check if items overlap
      if (nextItem.startMinutes < currentItem.endMinutes) {
        overlappingItems.push(nextItem);
      } else {
        break;
      }
    }

    // Assign columns to overlapping items
    if (overlappingItems.length > 1) {
      const columns: number[] = [];

      overlappingItems.forEach((item) => {
        // Find the first available column
        let column = 0;
        while (columns[column] && columns[column] > item.startMinutes) {
          column++;
        }

        // Don't change columns back
        if (item.column !== undefined && item.column > column) {
          column = item.column;
        }

        item.column = column;
        item.totalColumns = Math.max(item.totalColumns, column + 1);
        columns[column] = item.endMinutes;
      });

      // Update totalColumns for all overlapping items
      const maxColumns = Math.max(...overlappingItems.map((item) => item.column)) + 1;
      overlappingItems.forEach((item) => {
        item.totalColumns = maxColumns;
      });
    }
  }

  return processedItems;
}

export const getOperatingHours = (channels: TChannel[], calendar: TCalendar | undefined) => {
  const earliestSlotStartHour = channels
    .map((c) => c.slotTemplates.map((t) => t.from))
    .flat()
    .map((time) => {
      const [hourStr] = timeUTCToLocalWithoutOffset(time).split(":");
      return parseInt(hourStr, 10);
    });
  const lastSlotEndHour = channels
    .map((c) => c.slotTemplates.map((t) => t.to))
    .flat()
    .map((time) => {
      const [hourStr, minuteStr] = timeUTCToLocalWithoutOffset(time).split(":");
      let hour = parseInt(hourStr, 10);
      if (minuteStr !== "00") {
        hour += 1;
      }
      return hour;
    });

  const earliestAppointmentStartHour = (calendar?.calendar || [])
    .map((day) =>
      Array.from(
        Object.values(day.channels)
          .map((it) =>
            it.appointments.map(
              (
                a,

                // @ts-expect-error appointmentDate is not typed correctly
              ) => parseAbsolute(a.appointmentDate, getLocalTimeZone()).hour,
            ),
          )
          .flat(),
      ),
    )
    .flat();

  const lastAppointmentEndHour = (calendar?.calendar || [])
    .map((day) =>
      Array.from(
        Object.values(day.channels)
          .map((it) =>
            it.appointments.map(
              (
                a,

                // @ts-expect-error appointmentDate is not typed correctly
              ) =>
                parseAbsolute(a.appointmentDate, getLocalTimeZone()).add({ minutes: a.duration })
                  .hour,
            ),
          )
          .flat(),
      ),
    )
    .flat();

  return {
    from: Math.min(...earliestSlotStartHour, ...earliestAppointmentStartHour),
    to: Math.max(...lastSlotEndHour, ...lastAppointmentEndHour),
  };
};

export const isBeforeOperatingHours = (
  curTimeIndicator: { hour: number; minute: number } | undefined,
  earliestStartHour: number,
) => {
  if (!curTimeIndicator) return true;
  const result = earliestStartHour * 60 - 0.5 > curTimeIndicator.hour * 60;
  return result;
};

export const isAfterOperatingHours = (
  curTimeIndicator: { hour: number; minute: number } | undefined,
  latestEndHour: number,
) => {
  if (!curTimeIndicator) return true;
  const result = latestEndHour * 60 + 30 < curTimeIndicator.hour * 60 + curTimeIndicator.minute;
  return result;
};

export const moveAppointment = async (opts: {
  tenant: string;
  appointment: string;
  updateData: { agentId: string; appointmentDate: string };
  email?: string;
  locale: string;
}) => {
  if (!browser) return;

  let body: { [key: string]: string } = opts.updateData;
  if (opts.email) {
    body = {
      ...body,
      clientEmail: opts.email,
      clientLanguage: opts.locale,
    };
  }
  const res = await fetch(`/api/tenants/${opts.tenant}/appointments/${opts.appointment}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });

  if (res.status < 400) {
    return true;
  } else {
    if (res.status === 401) {
      goto(resolve(ROUTES.LOGIN));
    } else {
      console.error("Unable to update appointment", opts, res.status, res.statusText);
    }
    return false;
  }
};

export const cancelAppointment = async (opts: {
  tenant: string;
  appointment: string;
  email?: string;
  locale: string;
}) => {
  if (!browser) return;

  let body = {};
  if (opts.email) {
    body = {
      clientEmail: opts.email,
      clientLanguage: opts.locale,
    };
  }
  const res = await fetch(`/api/tenants/${opts.tenant}/appointments/${opts.appointment}/delete`, {
    method: "DELETE",
    body: JSON.stringify(body),
  });

  if (res.status < 400) {
    return true;
  } else {
    if (res.status === 401) {
      goto(resolve(ROUTES.LOGIN));
    } else {
      console.error("Unable to delete appointment", opts, res.status, res.statusText);
    }
    return false;
  }
};

export const denyAppointment = async (opts: {
  tenant: string;
  appointment: string;
  email?: string;
  locale: string;
}) => {
  if (!browser) return;

  let body = {};
  if (opts.email) {
    body = {
      clientEmail: opts.email,
      clientLanguage: opts.locale,
    };
  }
  const res = await fetch(`/api/tenants/${opts.tenant}/appointments/${opts.appointment}/deny`, {
    method: "POST",
    body: JSON.stringify(body),
  });

  if (res.status < 400) {
    return true;
  } else {
    if (res.status === 401) {
      goto(resolve(ROUTES.LOGIN));
    } else {
      console.error("Unable to deny appointment", opts, res.status, res.statusText);
    }
    return false;
  }
};

export const confirmAppointment = async (opts: {
  tenant: string;
  appointment: string;
  email?: string;
  locale: string;
}) => {
  if (!browser) return;

  let body = {};
  if (opts.email) {
    body = {
      clientEmail: opts.email,
      clientLanguage: opts.locale,
    };
  }
  const res = await fetch(`/api/tenants/${opts.tenant}/appointments/${opts.appointment}/confirm`, {
    method: "PUT",
    body: JSON.stringify(body),
  });

  if (res.status < 400) {
    return true;
  } else {
    if (res.status === 401) {
      goto(resolve(ROUTES.LOGIN));
    } else {
      console.error("Unable to confirm appointment", opts, res.status, res.statusText);
    }
    return false;
  }
};

export const progressAppointment = async (opts: {
  tenant: string;
  appointment: string;
  progress: string;
}) => {
  if (!browser) return;

  let body = {};
  body = {
    progress: opts.progress,
  };
  const res = await fetch(`/api/tenants/${opts.tenant}/appointments/${opts.appointment}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });

  if (res.status < 400) {
    return true;
  } else {
    if (res.status === 401) {
      goto(resolve(ROUTES.LOGIN));
    } else {
      console.error("Unable to progress appointment", opts, res.status, res.statusText);
    }
    return false;
  }
};

export const openAppointmentById = async (
  calendar: TCalendar,
  channels: TChannel[],
  appointmentId: string,
  callback: () => void,
) => {
  const allAppointments: AppointmentWithKeyShare[] = calendar.calendar.reduce((all, item) => {
    return [...all, ...Object.values(item.channels).flatMap((it) => it.appointments)];
  }, [] as AppointmentWithKeyShare[]);
  const appointment = allAppointments?.find((i) => i.id === appointmentId);
  const staffCryptoStore = get(staffCrypto);
  if (
    staffCryptoStore.crypto &&
    appointment?.encryptedPayload &&
    appointment.iv &&
    appointment.authTag &&
    appointment.staffKeyShare
  ) {
    const decrypted = await staffCryptoStore.crypto.decryptStaffAppointment({
      encryptedAppointment: {
        encryptedPayload: appointment.encryptedPayload,
        iv: appointment.iv,
        authTag: appointment.authTag,
      },
      staffKeyShare: appointment.staffKeyShare,
    });
    const channel = channels.find((it) => it.id === appointment.channelId);
    const curCalendarItem: TCalendarItem = {
      date: appointment.appointmentDate.toString(),
      id: appointment.id,
      duration: appointment.duration,
      status: serverAppointmentStatusToUiFilterStatus(appointment.status),
      start: "08:00",
      channelId: appointment.channelId,
      color: channel?.color || "",
      appointment: {
        ...appointment,
        encryptedPayload: appointment.encryptedPayload,
        iv: appointment.iv,
        authTag: appointment.authTag,
        dateTime: new Date(appointment.appointmentDate),
      },
      // TODO: get proper values
      column: 0,
    };
    calendarStore.setCurItem({ appointment: curCalendarItem, decrypted });
  }

  callback();
};

export const convertDate = (dateStr: string) => {
  const zonedDateTime = parseAbsoluteToLocal(dateStr);
  return toCalendarDate(zonedDateTime);
};

export const isShowingAppointmentProgress = (
  status: TCalendarItem["status"],
  dateTime: Date | undefined,
) => {
  return status === "booked" && dateTime && (isToday(dateTime) || isInThePast(dateTime));
};

export const groupAppointmentProgress = (
  a: SelectAppointmentProgress,
  b: SelectAppointmentProgress,
) => {
  const groups = ["NOT_STARTED", "WAITING", "IN_PROGRESS", "DONE", "UNKNOWN"];
  const indexA = groups.indexOf(a.group);
  const indexB = groups.indexOf(b.group);
  if (indexA === indexB) return 0;
  return indexA - indexB;
};

export const setViewCookie = (view: CalendarView) => {
  document.cookie = `calendarView=${view}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Strict`;
};
