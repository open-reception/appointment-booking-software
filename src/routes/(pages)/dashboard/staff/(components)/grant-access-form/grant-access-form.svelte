<script lang="ts">
  import { m } from "$i18n/messages.js";
  import { CenterLoadingState, CenterState } from "#lib/components/templates/empty-state/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { InlineCode } from "#lib/components/ui/inline-code/index.ts";
  import { TranslationWithComponent } from "#lib/components/ui/translation-with-component/index.ts";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import type { ClientTunnelResponse } from "#lib/server/services/appointment-service.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { staffCrypto } from "#lib/stores/staff-crypto.ts";
  import type { TStaff } from "#lib/types/users.ts";
  import { TriangleAlert } from "@lucide/svelte";
  import StopIcon from "@lucide/svelte/icons/octagon-x";
  import { toast } from "svelte-sonner";
  import { addStaffKeyShares, fetchClientTunnels } from "../utils";

  let { entity, done }: { entity: TStaff; done: () => void } = $props();
  const myUserRole = $derived($auth.user?.role);
  const tenantId = $derived($auth.user?.tenantId);
  let step: "init" | "fetch-tunnels" | "add-staff-key-shares" | "error-no-public-key" | "error" =
    $state("init");
  let isSubmitting = $state(false);
  let tunnels: ClientTunnelResponse[] = $state([]);

  const grantAccess = async () => {
    auth.refreshLastActive();
    if (!tenantId || !$staffCrypto.crypto) return;
    const cryptoClient = $staffCrypto.crypto;

    isSubmitting = true;
    step = "fetch-tunnels";

    try {
      // Fetching all tunnels
      tunnels = await fetchClientTunnels(tenantId);
      step = "add-staff-key-shares";

      // For each tunnel: decrypt currentStaffEncryptedTunnelKey with current user private key
      const allPublicKeys = await cryptoClient.fetchStaffPublicKeysByStaff(tenantId);
      const newUserPublicKeys = allPublicKeys.filter((x) => x.userId === entity.id);

      if (newUserPublicKeys.length === 0) {
        step = "error-no-public-key";
        return;
      }

      const nestedKeyShares = await Promise.all(
        tunnels.map(async (tunnel) => {
          if (!tunnel.currentStaffEncryptedTunnelKey) {
            throw new Error(`Missing current staff key share for tunnel ${tunnel.id}`);
          }

          const decryptedTunnelKey = await cryptoClient.decryptTunnelKeyByStaff(
            tunnel.currentStaffEncryptedTunnelKey,
          );

          const encryptedForNewStaff = await cryptoClient.encryptTunnelKeyForStaff(
            newUserPublicKeys,
            decryptedTunnelKey,
          );

          if (encryptedForNewStaff.length === 0) {
            throw new Error(`Failed to encrypt tunnel key for new staff on tunnel ${tunnel.id}`);
          }

          // One key share per (tunnel, passkey): the target user may have several passkeys,
          // each with its own public key the tunnel key must be wrapped for.
          return encryptedForNewStaff.map((it) => ({
            tunnelId: tunnel.id,
            passkeyId: it.passkeyId,
            encryptedTunnelKey: it.encryptedTunnelKey,
          }));
        }),
      );

      // Setting staff key shares
      const keyShares = nestedKeyShares.flat();
      const isOk = await addStaffKeyShares(tenantId, entity.id, keyShares);
      if (isOk) {
        isSubmitting = false;
        toast.success(m["staff.access.success"]({ name: entity.name }));
        done();
      } else {
        step = "error";
        toast.error(m["staff.access.error.title"]());
        isSubmitting = false;
      }
    } catch (error) {
      console.error(error);
      step = "error";
      toast.error(m["staff.access.error.title"]());
      isSubmitting = false;
    }
  };
</script>

<div class="flex flex-col gap-3">
  <Text style="sm" class="text-muted-foreground -mt-2 font-normal">
    <TranslationWithComponent
      translation={m["staff.access.description"]({ name: "{name}" })}
      interpolations={[{ param: "{name}", value: entity.name, snippet: inlineCode }]}
    />
  </Text>
  {#if myUserRole === "GLOBAL_ADMIN"}
    <CenterState
      headline={m["staff.access.unavailable.title"]()}
      description={m["staff.access.unavailable.description"]()}
      Icon={StopIcon}
      size="sm"
    />
  {:else if step === "init"}
    <Button
      size="lg"
      type="button"
      onclick={grantAccess}
      isLoading={isSubmitting}
      disabled={isSubmitting}
    >
      {m["staff.access.action"]()}
    </Button>
  {:else if step === "fetch-tunnels"}
    <CenterLoadingState label={m["staff.access.loadingTunnels"]()} />
  {:else if step === "add-staff-key-shares"}
    <CenterLoadingState label={m["staff.access.loadingAddingKeyShares"]()} />
  {:else if step === "error-no-public-key"}
    <CenterState
      headline={m["staff.access.errorNoPublicKey.title"]()}
      description={m["staff.access.errorNoPublicKey.description"]()}
      Icon={TriangleAlert}
      size="sm"
    />
  {:else if step === "error"}
    <CenterState
      headline={m["staff.access.error.title"]()}
      description={m["staff.access.error.description"]()}
      Icon={TriangleAlert}
      size="sm"
    />
  {/if}
</div>

{#snippet inlineCode(value: string | number)}
  <InlineCode>{value}</InlineCode>
{/snippet}
