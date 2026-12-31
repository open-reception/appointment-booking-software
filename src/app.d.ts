// See https://svelte.dev/docs/kit/types#app.d.ts

import type { SelectUser } from "#lib/server/db/central-schema.ts";
import type { Locale } from "#i18n/runtime.js";

interface SessionInfo {
  passkeyId?: string;
  session: {
    sessionId: string;
    exp: number;
  };
}

// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    interface Locals {
      user?: SelectUser & SessionInfo;
      locale?: Locale;
    }
    // interface PageData {}
    interface PageState {
      email?: string;
      id?: string;
      appointmentId?: string;
      tenantId?: string;
      date?: string;
      isNavigatingOnCalendarPage?: boolean;
      action?: "add";
    }
    // interface Platform {}
  }
  interface PageState {
    email?: string;
  }
}

export {};
