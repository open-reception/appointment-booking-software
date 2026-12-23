import PinReset from "#lib/emails/PinReset.svelte";
import { renderOutputToHtml } from "#lib/emails/utils.ts";
import type { SelectTenant } from "#lib/server/db/central-schema.ts";
import type { RequestHandler } from "@sveltejs/kit";
import { render } from "svelte/server";

export const GET: RequestHandler = async () => {
  const emailRender = render(PinReset, {
    props: {
      locale: "en",
      user: {
        email: "max.mustermann@example.com",
        language: "en",
      },
      tenant: { longName: "Praxis Dr. Jane Doe" } as SelectTenant,
      loginUrl: "https://open-reception.org/login",
    },
  });
  const html = renderOutputToHtml(emailRender);

  return new Response(html, {
    headers: {
      "Content-Type": "text/html",
    },
  });
};
