import { page } from "$app/state";
import { ROUTES } from "#lib/const/routes.ts";

export const isCurrentSection = (sectionId: string | undefined): boolean => {
  const currentId = page.route.id;
  if (!sectionId || !currentId) return false;

  if (sectionId === ROUTES.DASHBOARD.MAIN) {
    return currentId === sectionId;
  }

  return currentId === sectionId || currentId.startsWith(`${sectionId}/`);
};
