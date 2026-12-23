<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { publicStore } from "#lib/stores/public.js";
  import { CalendarPlus, Check } from "@lucide/svelte/icons";

  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { Headline, Text } from "#lib/components/ui/typography/index.ts";
  import { ROUTES } from "#lib/const/routes.js";
  import { downloadIcsForClient, tenantAddressToIcsLocation } from "#lib/utils/ics.ts";
  import { resest } from "./utils";
  import { getCurrentTranslation } from "#lib/utils/localizations.ts";
  import { toast } from "svelte-sonner";

  const tenant = $derived($publicStore.tenant);
  const channels = $derived($publicStore.channels);
  const appointment = $derived($publicStore.newAppointment);
  const channel = $derived(channels?.find((c) => c.id === appointment?.channel));
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-col gap-6">
    <div class="flex flex-col gap-0">
      <div class="flex items-center gap-2">
        <Check class="text-primary size-5" />
        <Headline level="h1" style="h5">
          {channel?.requiresConfirmation
            ? m["public.steps.complete.request.title"]()
            : m["public.steps.complete.book.title"]()}
        </Headline>
      </div>
      <Text style="sm" class="text-muted-foreground font-normal">
        {channel?.requiresConfirmation
          ? m["public.steps.complete.request.description"]({
              name: tenant?.longName || m["unknown"](),
            })
          : m["public.steps.complete.book.description"]()}
      </Text>
    </div>
    <div class="grid gap-2 sm:grid-cols-2">
      <div class="row-start-2 flex w-full grow flex-col items-center gap-1 sm:row-start-1">
        <Button
          onclick={() => {
            if (tenant && channel && appointment.slot && appointment.id) {
              downloadIcsForClient(new URL(window.location.host), [
                {
                  id: appointment.id,
                  isRequested: channel.requiresConfirmation,
                  title: `${tenant?.longName || m["unknown"]()}: ${channel ? getCurrentTranslation(channel!.names) : m["unknown"]()}`,
                  location: tenantAddressToIcsLocation(tenant.address),
                  start: appointment.slot.datetime.toDate("UTC"),
                  duration: appointment.slot.duration,
                  attendees: [
                    {
                      name: appointment.agent?.name || m["unknown"](),
                      email: "user@openreception",
                    },
                  ],
                },
              ]);
            } else {
              toast.error(m["public.steps.complete.download.error"]());
            }
          }}
          class="w-full grow"
        >
          <CalendarPlus class="size-4" />
          {m["public.steps.complete.download.action"]()}
        </Button>
        <Text style="xs" class="text-muted-foreground px-4 text-center font-normal">
          {m["public.steps.complete.download.hint"]()}
        </Text>
      </div>
      <Button
        variant="outline"
        onclick={() => {
          resest();
          goto(resolve(ROUTES.BOOK_APPOINTMENT, { id: "" }));
        }}
        class="row-start-1 w-full"
      >
        {m["public.steps.complete.action"]()}
      </Button>
    </div>
  </div>
</div>
