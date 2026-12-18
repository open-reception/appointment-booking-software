import logger from "#lib/logger/index.ts";
import { generateRegistrationBootstrapToken } from "#lib/server/auth/registration-bootstrap.ts";
import { removeAuthCookies } from "#lib/server/utils/cookies.ts";
import type { Actions, PageServerLoad } from "./$types";
import type { Error, Success } from "./types";

const log = logger.setContext(import.meta.filename);

export const load: PageServerLoad = async (event) => {
  // Remove any existing access token cookie
  removeAuthCookies(event);
};

export const actions: Actions = {
  default: async (event) => {
    const resp = await event.fetch("/api/auth/confirm", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token: event.params.token }),
    });

    const success = resp.status < 400;
    try {
      const rawBody = await resp.text();
      const body = rawBody ? JSON.parse(rawBody) : {};

      if (success && typeof body.id === "string" && typeof body.email === "string") {
        const registrationBootstrapToken = await generateRegistrationBootstrapToken({
          userId: body.id,
          email: body.email,
        });

        if (registrationBootstrapToken) {
          event.cookies.set("webauthn-registration-bootstrap", registrationBootstrapToken, {
            httpOnly: true,
            secure: true,
            sameSite: "strict",
            path: "/",
            maxAge: 60 * 15,
          });
        }

        return {
          confirmation: {
            success: true,
            isSetup: body.isSetup ?? false,
            id: body.id,
            email: body.email,
            tenantId: body.tenantId ?? null,
          } satisfies Success,
        };
      }

      return {
        confirmation: { success: false, isSetup: false } satisfies Error,
      };
    } catch (error) {
      log.error("Failed to parse confirm token response", {
        error,
        status: resp.status,
        contentType: resp.headers.get("content-type"),
      });
      return {
        confirmation: { success: false, isSetup: false } satisfies Error,
      };
    }
  },
};
