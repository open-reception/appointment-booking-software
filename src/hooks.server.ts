import { logger } from "#lib/logger/index.ts";
import { sequence } from "@sveltejs/kit/hooks";
import { startupHandle } from "./server-hooks/startupHandle";
import { corsHandle } from "./server-hooks/corsHandle";
import { loggingHandle } from "./server-hooks/loggingHandle";
import { rateLimitHandle } from "./server-hooks/rateLimitHandle";
import { secHeaderHandle } from "./server-hooks/secHeaderHandle";
import { apiAuthHandle } from "./server-hooks/apiAuthHandle";
import { authGuard } from "./server-hooks/authGuard";
import { i18nHandle } from "./server-hooks/i18nHandle";
import { building } from "$app/env";
import type { HandleServerError } from "@sveltejs/kit/hooks";

export const handleError: HandleServerError = ({ error, event, kind }) => {
  const errorLogger = logger.setContext("ERROR_HANDLER");
  const errorMessage =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : String(error);
  const stack =
    typeof error === "object" && error !== null && "stack" in error
      ? String(error.stack)
      : undefined;

  errorLogger.error("Unhandled error occurred", {
    error: errorMessage,
    stack,
    kind,
    url: event.url.pathname,
    method: event.request.method,
    userAgent: event.request.headers.get("user-agent"),
    ip: !building ? event.getClientAddress() : "server",
  });

  return {
    message: "Internal server error occurred",
  };
};

export const handle = sequence(
  startupHandle,
  loggingHandle,
  i18nHandle,
  rateLimitHandle,
  corsHandle,
  secHeaderHandle,
  apiAuthHandle,
  authGuard,
);
