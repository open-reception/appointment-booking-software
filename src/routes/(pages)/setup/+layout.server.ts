import { ROUTES } from "#lib/const/routes.js";
import { UserService } from "#lib/server/services/user-service.ts";
import { resolve } from "$app/paths";
import { redirect } from "@sveltejs/kit";

export const load = async (event) => {
  // Some routes should not be accessed, once an admin is created
  const cleanedId = event.route.id.replace("/(pages)", "");
  const blocklist = [
    resolve(ROUTES.SETUP.MAIN),
    resolve(ROUTES.SETUP.CREATE_ADMIN_ACCOUNT),
    resolve(ROUTES.LOGIN),
  ];

  // Check if global admin exists
  const adminExists = await UserService.adminExists();
  // @ts-expect-error any string should be tested against blocklist
  if (blocklist.includes(cleanedId) && adminExists) {
    redirect(302, resolve(ROUTES.LOGIN));
  }
};
