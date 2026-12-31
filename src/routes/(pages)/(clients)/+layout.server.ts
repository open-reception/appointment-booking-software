import logger from "#lib/logger/index.ts";
import type { TPublicChannel, TPublicTenant } from "#lib/types/public.ts";
import { getCurrentTranslation } from "#lib/utils/localizations.ts";
import type { LayoutServerLoad } from "./$types";

const log = logger.setContext(import.meta.filename);

export const load: LayoutServerLoad = async (event) => {
  const tenant = event
    .fetch(`/api/public`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "same-origin",
    })
    .then(async (res) => {
      try {
        const body = await res.json();
        return body.tenant as TPublicTenant;
      } catch (error) {
        log.error("Failed to parse settings base response", { error });
      }
    });

  const channels = event
    .fetch(`/api/public/channels`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "same-origin",
    })
    .then(async (res) => {
      try {
        const body = await res.json();
        return (
          body.channels.sort((a: TPublicChannel, b: TPublicChannel) =>
            getCurrentTranslation(a.names).localeCompare(getCurrentTranslation(b.names)),
          ) || ([] as TPublicChannel[])
        );
      } catch (error) {
        log.error("Failed to parse settings base response", { error });
      }
    });

  return {
    streaming: { tenant, channels },
  };
};
