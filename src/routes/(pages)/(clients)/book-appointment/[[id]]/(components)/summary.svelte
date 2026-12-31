<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { getLocale } from "#i18n/runtime.js";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import { ERRORS } from "#lib/errors.ts";
  import { publicStore } from "#lib/stores/public.js";
  import type { TPublicAppointment } from "#lib/types/public.ts";
  import { toast } from "svelte-sonner";

  const { proceed }: { proceed: (a: Partial<TPublicAppointment>) => void } = $props();

  const tenant = $derived($publicStore.tenant);
  const channels = $derived($publicStore.channels);
  const appointment = $derived($publicStore.newAppointment);
  const channel = $derived(channels?.find((c) => c.id === appointment?.channel));
  let isSubmitting = $state(false);

  const onSubmit = async () => {
    isSubmitting = true;
    if (
      appointment &&
      appointment.data &&
      appointment.slot &&
      appointment.agent &&
      $publicStore.crypto &&
      tenant &&
      channel
    ) {
      $publicStore.crypto
        .createAppointment(
          appointment.data,
          appointment.slot.datetime.toDate("UTC").toISOString(),
          appointment.agent.id,
          channel.id,
          appointment.slot.duration,
          tenant.id,
          Boolean(appointment.isNewClient),
          getLocale() || "en",
        )
        .then((id) => {
          proceed({
            ...appointment,
            id,
            step: "COMPLETE",
          });
        })
        .catch((error: unknown) => {
          if (error instanceof Error && error.message === ERRORS.APPOINTMENTS.AGENT_NOT_AVAILABLE) {
            toast.error(m["public.steps.summary.errorSlotUnavailable"]());
          } else {
            toast.error(m["public.steps.summary.error"]());
          }
        })
        .finally(() => {
          isSubmitting = false;
        });
      return;
    }

    isSubmitting = false;
  };
</script>

<div class="flex flex-col gap-4 pb-1">
  <Text style="sm" class="font-medium">
    {m["public.steps.summary.title"]()}
  </Text>
  {#if channel}
    <div class="flex flex-col gap-4">
      {#if channel.requiresConfirmation}
        <Text style="xs" class="text-muted-foreground text-center">
          {m["public.steps.summary.request.hint"]()}
        </Text>
      {/if}
      <Button isLoading={isSubmitting} disabled={isSubmitting} onclick={onSubmit}>
        {#if channel.requiresConfirmation}
          {m["public.steps.summary.request.action"]()}
        {:else}
          {m["public.steps.summary.book.action"]()}
        {/if}
      </Button>
    </div>
  {/if}
</div>
