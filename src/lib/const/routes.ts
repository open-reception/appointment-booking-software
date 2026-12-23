export const ROUTES = {
  MAIN: "/(pages)/(clients)",
  BOOK_APPOINTMENT: "/(pages)/(clients)/book-appointment/[[id]]",
  SETUP: {
    MAIN: "/(pages)/setup",
    CREATE_ADMIN_ACCOUNT: "/(pages)/setup/create-admin-account",
    CHECK_EMAIL: "/(pages)/setup/check-email",
  },
  SETUP_PASSKEY: "/(pages)/confirm/setup-passkey",
  RESEND_CONFIRMATION: "/(pages)/confirm/resend",
  CLIENTS: {
    MAIN: "/(pages)/(clients)/clients",
    LOGIN: "/(pages)/(clients)/clients/login",
  },
  LOGIN: "/(pages)/login",
  LOGOUT: "/(pages)/logout",
  DASHBOARD: {
    MAIN: "/(pages)/dashboard",
    TENANTS: "/(pages)/dashboard/tenants",
    CALENDAR: "/(pages)/dashboard/calendar",
    STAFF: "/(pages)/dashboard/staff",
    AGENTS: "/(pages)/dashboard/agents",
    CHANNELS: "/(pages)/dashboard/channels",
    CHANNEL: "/(pages)/dashboard/channels/[channelId]",
    CHANNEL_SLOTS: "/(pages)/dashboard/channels/[channelId]/slots",
    CHANNEL_PUBLIC_BOOKING: "/(pages)/dashboard/channels/[channelId]/public-booking",
    ABSENCES: "/(pages)/dashboard/absences",
    SETTINGS: {
      MAIN: "/(pages)/dashboard/settings",
      GENERAL: "/(pages)/dashboard/settings/general",
      ADDRESS: "/(pages)/dashboard/settings/address",
      LINKS: "/(pages)/dashboard/settings/links",
      ADVANCED: "/(pages)/dashboard/settings/advanced",
    },
    ACCOUNT: {
      MAIN: "/(pages)/dashboard/account",
      GENERAL: "/(pages)/dashboard/account/general",
      PASSKEYS: "/(pages)/dashboard/account/passkeys",
      CHANGE_EMAIL: "/(pages)/dashboard/account/change-email",
      CHANGE_PASSPHRASE: "/(pages)/dashboard/account/change-passphrase",
    },
  },
} as const;

export const getChannelRoute = (
  channelRoute:
    | typeof ROUTES.DASHBOARD.CHANNEL
    | typeof ROUTES.DASHBOARD.CHANNEL_SLOTS
    | typeof ROUTES.DASHBOARD.CHANNEL_PUBLIC_BOOKING,
  channelId: string,
): string => {
  return channelRoute.replace("[channelId]", channelId);
};
