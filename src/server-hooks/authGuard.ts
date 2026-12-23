import { redirect } from "@sveltejs/kit";
import type { Handle } from "@sveltejs/kit/hooks";
import { SessionService } from "#lib/server/auth/session-service.ts";
import { AuthorizationService } from "#lib/server/auth/authorization-service.ts";
import { getAccessToken } from "./utils/accessToken";
import { ROUTES } from "#lib/const/routes.ts";
import { resolve as resolvePath } from "$app/paths";

export const authGuard: Handle = async ({ event, resolve }) => {
  const { url } = event;
  const path = url.pathname;

  // Do not handle api paths
  if (path.startsWith("/api")) {
    return resolve(event);
  }

  // Only guard protected routes
  const routeId = event.route.id;
  const dashboard = ROUTES.DASHBOARD.MAIN;

  const isDashboardRoute = routeId === dashboard || routeId?.startsWith(`${dashboard}/`) === true;
  if (isDashboardRoute) {
    // Check for accessToken
    const accessToken: string | null = getAccessToken(event);
    if (!accessToken) redirect(302, resolvePath(ROUTES.LOGIN));

    // Verify access token with database session check
    const sessionData = await SessionService.validateTokenWithDB(accessToken);
    if (!sessionData) redirect(302, resolvePath(ROUTES.LOGIN));

    // Set user in auth store for SSR
    event.locals.user = {
      ...sessionData.user,
      session: {
        sessionId: sessionData.sessionId,
        exp: sessionData.exp.valueOf(),
      },
      passkeyId: sessionData.passkeyId,
    };

    switch (true) {
      case isDashboardRoute &&
        AuthorizationService.hasAnyRole(sessionData.user, [
          "GLOBAL_ADMIN",
          "TENANT_ADMIN",
          "STAFF",
        ]):
        return resolve(event);
      default:
        // Access not granted
        redirect(302, resolvePath(ROUTES.LOGIN));
    }
  }

  return resolve(event);
};
