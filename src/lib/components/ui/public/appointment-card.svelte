<script lang="ts">
  import { m } from "#i18n/messages.js";
  import * as Card from "#lib/components/ui/card/index.ts";
  import { Headline, Text } from "#lib/components/ui/typography/index.ts";
  import { publicStore } from "#lib/stores/public.ts";
  import { cn } from "#lib/utils.ts";
  import { toDisplayDateTime } from "#lib/utils/datetime.ts";
  import { Calendar, Eye, FileText, User } from "@lucide/svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { resest } from "../../../../routes/(pages)/(clients)/book-appointment/[[id]]/(components)/utils";
  import { Button } from "../button";
  import LocalizedText from "./localized-text.svelte";

  let { class: className }: HTMLAttributes<HTMLDivElement> = $props();
  const tenant = $derived($publicStore.tenant);
  const appointment = $derived($publicStore.newAppointment);
  const channels = $derived($publicStore.channels || []);
  const channel = $derived(channels.find((ch) => ch.id === appointment?.channel));
</script>

{#if tenant && appointment}
  <Card.Root class={cn("rounded-lg p-3", className)}>
    <Card.Title class="flex gap-3">
      {#if typeof tenant.logo === "string" && tenant.logo}
        <img
          src={tenant.logo}
          alt={tenant.longName}
          class="border-muted block size-15 rounded-lg border object-cover object-center"
          loading="lazy"
        />
      {/if}
      <div class="flex flex-col gap-5">
        <div class="flex flex-col gap-1">
          <Headline level="h1" style="h6">
            {tenant?.longName}
          </Headline>
          <Text style="xs" color="medium" class="font-normal whitespace-pre-line">
            {m["public.bookAppointment"]()}
          </Text>
        </div>
        {#if channel}
          <div class="flex flex-col gap-1">
            <div>
              <Text style="sm">
                <LocalizedText translations={channel.names} />
              </Text>
              {#if appointment.step !== "COMPLETE"}
                <Button
                  onclick={() => resest()}
                  variant="link"
                  size="xs"
                  class="text-normal text-muted-foreground h-auto p-0 font-normal"
                >
                  {m.edit()}
                </Button>
              {/if}
            </div>
            {#if channel.requiresConfirmation}
              <div class="flex max-w-4/5 items-start gap-2">
                <Eye class="text-muted-foreground mt-0.5 size-3 shrink-0" />
                <Text style="xs" class="text-muted-foreground font-normal">
                  {m["public.appointment.requiresConfirmation"]({ name: tenant.longName })}
                </Text>
              </div>
            {/if}
            {#if appointment.agent || appointment.agent === null}
              <div class="flex items-start gap-2">
                <User class="mt-1 size-3 shrink-0" />
                <Text style="sm" class="font-normal">
                  {appointment.agent?.name || m["public.anyAgent"]()}
                </Text>
              </div>
            {/if}
            {#if appointment.slot}
              <div class="flex items-start gap-2">
                <Calendar class="mt-1 size-3 shrink-0" />
                <Text style="sm" class="font-normal">
                  {toDisplayDateTime(appointment.slot.datetime.toDate("UTC"))}
                </Text>
              </div>
            {/if}
            {#if appointment.data}
              <div class="flex items-start gap-2">
                <FileText class="mt-1 size-3 shrink-0" />
                <Text style="sm" class="font-normal">
                  {appointment.data.name}<br />
                  <a class="break-all underline" href={`mailto:${appointment.data.email}`}>
                    {appointment.data.email}
                  </a>
                  {#if appointment.data.phone}
                    <br />
                    <a class="break-all underline" href={`tel:${appointment.data.phone}`}>
                      {appointment.data.phone}
                    </a>
                  {/if}
                </Text>
              </div>
            {/if}
          </div>
        {/if}
      </div>
    </Card.Title>
  </Card.Root>
{/if}
