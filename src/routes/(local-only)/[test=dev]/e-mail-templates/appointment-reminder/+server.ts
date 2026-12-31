import AppointmentReminder from "#lib/emails/AppointmentReminder.svelte";
import { renderOutputToHtml } from "#lib/emails/utils.ts";
import type { SelectTenant } from "#lib/server/db/central-schema.ts";
import type { SelectAppointment } from "#lib/server/db/tenant-schema.ts";
import type { RequestHandler } from "@sveltejs/kit";
import { render } from "svelte/server";

export const GET: RequestHandler = async () => {
  const emailRender = render(AppointmentReminder, {
    props: {
      locale: "en",
      user: {
        email: "max.mustermann@example.com",
        language: "en",
      },
      tenant: { longName: "Praxis Dr. Jane Doe" } as SelectTenant,
      appointment: {
        appointmentDate: new Date("2024-06-30T10:00:00"),
        agentName: "Dr. John Doe",
      } as SelectAppointment & { agentName: string },
      channel: {
        id: "channel-123",
        names: {
          en: "Vaccination Appointment",
          de: "Impftermin",
        },
        descriptions: {},
        agents: [],
        slotTemplates: [],
        staffIds: [],
        color: "",
        pause: false,
        isPublic: true,
        requiresConfirmation: false,
        archived: false,
        deadlines: {},
      },
      address: {
        street: "Musterstraße",
        number: "1",
        additionalAddressInfo: "Hinterhaus",
        zip: "20000",
        city: "Hamburg",
      },
      cancelUrl: "https://open-reception.org/appointments/cancel/abc123",
    },
  });
  const html = renderOutputToHtml(emailRender);
  return new Response(html, {
    headers: {
      "Content-Type": "text/html",
    },
  });
};
