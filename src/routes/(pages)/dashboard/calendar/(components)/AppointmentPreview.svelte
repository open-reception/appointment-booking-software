<script lang="ts">
  import { page } from "$app/state";
  import { m } from "#i18n/messages.js";
  import type { AppointmentData } from "#lib/client/appointment-crypto.ts";
  import { Button, type ButtonProps } from "#lib/components/ui/button/index.ts";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import { type SelectAppointmentProgress } from "#lib/server/db/tenant-schema.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { calendarStore } from "#lib/stores/calendar.ts";
  import { staffCrypto } from "#lib/stores/staff-crypto.ts";
  import { type TCalendarItem } from "#lib/types/calendar.ts";
  import { cn } from "#lib/utils.ts";
  import Loader2Icon from "@lucide/svelte/icons/loader-2";
  import AppointmentProgressIcon from "./AppointmentProgressIcon.svelte";
  import { isShowingAppointmentProgress } from "./utils";

  let {
    item,
    scale,
  }: {
    item: TCalendarItem;
    scale: number;
  } = $props();

  let decrypted = $state<AppointmentData | undefined>();
  let error = $state<string | undefined>();

  $effect(() => {
    if (!decrypted) {
      if ($staffCrypto.isAuthenticated) {
        decrypt();
      } else {
        error = "Keys missing";
      }
    }
  });

  const errors = {
    missingKeyShare: "Missing key share",
  };

  const decrypt = async (retry = true) => {
    error = undefined;

    if (!item.appointment) {
      console.error("Unable to decrypt appointment data - no appointment data in item.", item.id);
      error = "Missing data";
      return;
    }

    // Check if we have all required encrypted data
    if (!item.appointment.encryptedPayload || !item.appointment.iv || !item.appointment.authTag) {
      console.error("Unable to decrypt appointment data - missing encrypted fields.", item.id);
      error = "Missing encrypted data";
      return;
    }

    // Check if we have staffKeyShare
    if (!item.appointment.staffKeyShare) {
      console.error("Unable to decrypt appointment data - missing staffKeyShare.", item.id);
      error = errors.missingKeyShare;
      return;
    }

    // Wait for crypto to be initialized (max 5 seconds)
    if (!$staffCrypto.isAuthenticated || !$staffCrypto.crypto) {
      const maxWaitTime = 5000;
      const startTime = Date.now();

      while (!$staffCrypto.isAuthenticated && Date.now() - startTime < maxWaitTime) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      if (!$staffCrypto.isAuthenticated || !$staffCrypto.crypto) {
        const user = $auth.user;
        if (retry && user && user.tenantId) {
          console.warn("Staff crypto not initialized, retrying decryption...");
          await staffCrypto.authenticateAndWait(user.id, user.tenantId);
          decrypt(false);
          return;
        }
        error = "Crypto not initialized";
        console.error("Staff crypto not initialized after waiting");
        return;
      }
    }

    try {
      // Client-side decryption using the appointment data from calendar response
      decrypted = await $staffCrypto.crypto.decryptStaffAppointment({
        encryptedAppointment: {
          encryptedPayload: item.appointment.encryptedPayload,
          iv: item.appointment.iv,
          authTag: item.appointment.authTag,
        },
        staffKeyShare: item.appointment.staffKeyShare,
      });
    } catch (err) {
      console.error("Error decrypting appointment:", item.id);
      error = err instanceof Error ? err.message : "Decryption failed";
    }
  };

  const setCalendarItem = () => {
    if (decrypted) {
      calendarStore.setCurItem({ appointment: item, decrypted });
    }
  };
</script>

{#if error === errors.missingKeyShare}
  <div class="text-destructive flex h-full items-center gap-1 px-1">
    <Text style="xs" class="leading-none text-(--channel-color-contrast)" title={error}>
      ⚠️ {m["calendar.decryptingErrorNoKeyShare"]()}
    </Text>
  </div>
{:else if error}
  <div class="text-destructive flex h-full items-center gap-1 px-1">
    <Text style="xs" class="leading-none text-(--channel-color-contrast)" title={error}>
      ⚠️ {m["calendar.decryptingError"]()}
    </Text>
  </div>
{:else if decrypted === undefined}
  <div class="flex h-full items-center gap-1 px-1">
    <Loader2Icon class="h-3/4 max-h-4 w-auto animate-spin" />
    <Text style="xs" class="leading-none text-(--channel-color-contrast)">
      {m["calendar.decrypting"]()}
    </Text>
  </div>
{:else if decrypted}
  {@render previewButton()}
{/if}

{#snippet previewButton(props: ButtonProps = {})}
  {#if decrypted}
    <Button
      class={cn(
        "m-0 h-full w-full cursor-pointer items-start! justify-start! rounded-none px-0.5! py-0! text-left break-all whitespace-pre-line text-(--channel-color-contrast) hover:bg-transparent! hover:text-(--channel-color-contrast) focus:ring-1",
        scale === 1 ? "text-xs" : "",
      )}
      variant="ghost"
      onclick={setCalendarItem}
      {...props}
    >
      <div class="flow-root">
        {#if isShowingAppointmentProgress(item.status, item.appointment?.dateTime)}
          {#await page.data.streamed.progressStates as Promise<SelectAppointmentProgress[]> then progressStates}
            {#if progressStates && progressStates.length > 0}
              {@const curProgress = progressStates.find((ps) => ps.state === item.progress)}
              {#if curProgress}
                {@const shouldSpin =
                  curProgress.group === "IN_PROGRESS" && ["REFRESH_CW"].includes(curProgress.icon)}
                <AppointmentProgressIcon
                  icon={curProgress.icon}
                  class={cn(
                    "-mt-0.5 mr-0.5 inline-block size-3 p-0! leading-3",
                    shouldSpin ? "animate-[spin-pause_3s_ease-in-out_infinite]" : "",
                  )}
                />
              {/if}
            {/if}
          {/await}
        {/if}
        {decrypted.name}
      </div>
    </Button>
  {/if}
{/snippet}

<style>
  @keyframes spin-pause {
    0%,
    100% {
      transform: rotate(0deg);
    }
    50% {
      transform: rotate(360deg);
    }
  }
</style>
