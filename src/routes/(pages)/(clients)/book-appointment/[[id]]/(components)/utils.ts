import { browser } from "$app/env";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { ROUTES } from "#lib/const/routes.ts";
import { publicStore } from "#lib/stores/public.ts";
import type { TPublicAppointment, TPublicSchedule } from "#lib/types/public.ts";
import { getLocalTimeZone, today } from "@internationalized/date";
import { get } from "svelte/store";

export const proceed = (
  newAppointment: Partial<TPublicAppointment>,
): Partial<TPublicAppointment> => {
  const curAppointment = get(publicStore).newAppointment;
  switch (true) {
    case newAppointment.step === "COMPLETE": {
      const updatedAppointment: TPublicAppointment = {
        ...newAppointment,
        step: "COMPLETE",
        id: newAppointment.id,
      };
      if (curAppointment.step !== "COMPLETE") {
        publicStore.update((state) => ({
          ...state,
          newAppointment: updatedAppointment,
        }));
      }
      return updatedAppointment;
    }
    case newAppointment.step === "SUMMARY": {
      const updatedAppointment: TPublicAppointment = {
        ...newAppointment,
        step: "SUMMARY",
      };
      if (curAppointment.step !== "SUMMARY") {
        publicStore.update((state) => ({
          ...state,
          newAppointment: updatedAppointment,
        }));
      }
      return updatedAppointment;
    }
    case Boolean(newAppointment.data) &&
      Boolean(newAppointment.slot) &&
      Boolean(newAppointment.channel) &&
      Boolean(newAppointment.agent): {
      const isLoggedIn = get(publicStore).crypto?.isClientAuthenticated() ?? false;
      const updatedAppointment: TPublicAppointment = {
        ...newAppointment,
        step: isLoggedIn ? "SUMMARY" : "LOGIN",
      };
      if (!curAppointment.data) {
        publicStore.update((state) => ({
          ...state,
          newAppointment: updatedAppointment,
        }));
      }
      return updatedAppointment;
    }
    case Boolean(newAppointment.slot) &&
      Boolean(newAppointment.channel) &&
      Boolean(newAppointment.agent): {
      const updatedAppointment: TPublicAppointment = {
        ...newAppointment,
        step: "ADD_PERSONAL_DATA",
      };
      if (!curAppointment.slot) {
        publicStore.update((state) => ({
          ...state,
          newAppointment: updatedAppointment,
        }));
      }
      return updatedAppointment;
    }
    case Boolean(newAppointment.channel) &&
      (Boolean(newAppointment.agent) || newAppointment.agent === null): {
      const updatedAppointment: TPublicAppointment = { ...newAppointment, step: "SELECT_SLOT" };
      if (!curAppointment.agent) {
        publicStore.update((state) => ({
          ...state,
          newAppointment: updatedAppointment,
        }));
      }
      return updatedAppointment;
    }
    case Boolean(newAppointment.channel): {
      const updatedAppointment: TPublicAppointment = { ...newAppointment, step: "SELECT_AGENT" };
      if (!curAppointment.channel) {
        publicStore.update((state) => ({
          ...state,
          newAppointment: updatedAppointment,
        }));
      }
      goto(resolve(ROUTES.BOOK_APPOINTMENT, { id: newAppointment.channel }));
      return { ...newAppointment, step: "SELECT_AGENT" };
    }
    default:
      return { ...newAppointment, step: "SELECT_CHANNEL" };
  }
};

export const resest = () => {
  goto(resolve(ROUTES.BOOK_APPOINTMENT, { id: "" }), { refreshAll: true });
};

export const fetchSchedule = async (opts: {
  tenant: string;
  channel: string;
  agent: string | null;
  year: number;
  month: number;
}) => {
  if (!browser) return;

  const curDate = today(getLocalTimeZone());

  // Return empty list for past months
  if (opts.year < curDate.year || (opts.year === curDate.year && opts.month < curDate.month)) {
    return [];
  }
  const startDay = curDate.year === opts.year && curDate.month === opts.month ? curDate.day : 1;
  const lastDayOfMonth = new Date(opts.year, opts.month, 0).getDate();

  const startDate = new Date(Date.UTC(opts.year, opts.month - 1, startDay, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(opts.year, opts.month - 1, lastDayOfMonth, 23, 59, 59, 999));

  const params = new URLSearchParams({
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    timeZone: getLocalTimeZone().toString(),
    channel: opts.channel,
    agent: opts.agent || "",
  });
  const res = await fetch(`/api/tenants/${opts.tenant}/schedule?${params}`, {
    method: "GET",
  });

  if (res.status < 400) {
    try {
      const data = await res.json();
      return data.schedule as TPublicSchedule["schedule"];
    } catch (error) {
      console.error("Unable to parse public agents response", error);
    }
  } else {
    console.error("Invalid public agents response");
  }
};
