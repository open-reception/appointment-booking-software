import { dev } from "$app/env";
import logger from "#lib/logger/index.ts";
import { db } from "#lib/server/db/index.ts";
import { tenant } from "#lib/server/db/central-schema.ts";
import { eq } from "drizzle-orm";

export const getTenantIdByDomain = async (
  domain: string,
  chooseFirstTenantLocally?: boolean,
): Promise<string | null> => {
  if (dev && chooseFirstTenantLocally) {
    // Get the first tenant ID in development
    const tenants = await db
      .select({ id: tenant.id })
      .from(tenant)
      .orderBy(tenant.shortName)
      .limit(1);

    return (tenants.length > 0 && tenants[0].id) || null;
  } else {
    // Get tenant ID by domain in production
    const cleanDomain = domain.replace("https://", "");
    try {
      const tenants = await db
        .select({
          id: tenant.id,
        })
        .from(tenant)
        .where(eq(tenant.domain, cleanDomain))
        .limit(1);
      return tenants[0]?.id || null;
    } catch (error) {
      logger
        .setContext("API.Public.Utils")
        .error("Failed to get tenant ID by domain", { domain, error });
      throw error;
    }
  }
};
