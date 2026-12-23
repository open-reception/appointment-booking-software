<script lang="ts">
  import { goto } from "$app/navigation";
  import { m } from "#i18n/messages.js";
  import { Button } from "#lib/components/ui/button/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import type { EventReporter } from "#lib/components/ui/form/form-root.svelte";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { Label } from "#lib/components/ui/label/index.ts";
  import { Passkey } from "#lib/components/ui/passkey/index.ts";
  import type { PasskeyState } from "#lib/components/ui/passkey/state.svelte";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import logger from "#lib/logger/index.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { arrayBufferToBase64, fetchChallenge, getCredential } from "#lib/utils/passkey.ts";
  import { onMount } from "svelte";
  import { toast } from "svelte-sonner";
  import { writable, type Writable } from "svelte/store";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client as zodClient } from "sveltekit-superforms/adapters";
  import { baseSchema, formSchema } from "./schema";
  import { resolve } from "$app/paths";

  let { formId, onEvent }: { formId: string; onEvent: EventReporter } = $props();

  const form = superForm(
    {
      email: "",
      type: "passkey",
      id: "",
      passphrase: "passphrase",
      clientDataBase64: "",
      authenticatorDataBase64: "",
      signatureBase64: "",
    },
    {
      validators: zodClient(formSchema),
      onChange: (event) => {
        if (event.paths.includes("email")) {
          setProperPasskeyState();
        }
      },
      onResult: async (event) => {
        if (event.result.type === "success") {
          auth.setUser(event.result.data?.user);

          // Wait for cookies to be set before navigating to dashboard
          await new Promise((resolve) => setTimeout(resolve, 200));

          await goto(resolve(ROUTES.DASHBOARD.MAIN));
        } else {
          if ($formData.type === "passkey" && $formData.id === "") {
            onEvent({ isSubmitting: false });
            return; // Don't show error if passkey is not set yet
          }
          toast.error(m["login.error"]());
        }
        onEvent({ isSubmitting: false });
      },
      onSubmit: () => onEvent({ isSubmitting: true }),
    },
  );

  onMount(() => {
    $formData.type = "passkey";
  });

  const onToggle = () => {
    if ($formData.type === "passkey") {
      $formData = {
        ...$formData,
        type: "passphrase",
        passphrase: "",
      };
      onEvent({ isHidingSubmit: false });
    } else {
      $formData = {
        ...$formData,
        type: "passkey",
        id: "",
        clientDataBase64: "",
        authenticatorDataBase64: "",
        signatureBase64: "",
      };
      setProperPasskeyState();
      onEvent({ isHidingSubmit: true });
    }
  };

  const setProperPasskeyState = () => {
    const isOk = baseSchema.shape.email.safeParse($formData.email).success;
    if (isOk) {
      $passkeyLoading = "click";
    } else {
      $passkeyLoading = "initial";
    }
  };

  const onSetPasskey = async () => {
    $passkeyLoading = "loading";
    const challenge = await fetchChallenge($formData.email);

    if (!challenge) {
      $passkeyLoading = "error";
      logger.error("Failed to fetch challenge", { email: $formData.email });
    } else {
      $passkeyLoading = "user";

      // Call WebAuthn with PRF enabled (uses email as salt for multi-passkey support)
      const credentialResp = await getCredential({
        ...challenge,
        email: $formData.email,
        enablePRF: true, // Always enable PRF for staff authentication
      }).catch((error) => {
        $passkeyLoading = "error";
        logger.error("Failed to get credential", { ...challenge, error });
      });

      if (!credentialResp) {
        $passkeyLoading = "error";
        logger.error("Credential response is falsy");
        return;
      }

      // Update form data with passkey info
      const clientDataBase64 = arrayBufferToBase64(credentialResp.response.clientDataJSON);
      const authenticatorDataBase64 = arrayBufferToBase64(
        // @ts-expect-error response type needs to be fixed
        credentialResp.response.authenticatorData,
      );
      // @ts-expect-error response type needs to be fixed
      const signatureBase64 = arrayBufferToBase64(credentialResp.response.signature);
      $formData = {
        ...$formData,
        type: "passkey",
        id: credentialResp.id,
        authenticatorDataBase64,
        clientDataBase64,
        signatureBase64,
      };

      // Store authenticatorData and PRF output for later key reconstruction
      const passkeyId = credentialResp.id;

      // Extract PRF output from WebAuthn response (if PRF was enabled)
      let prfOutputBase64: string | undefined;
      if (credentialResp.prfOutput) {
        prfOutputBase64 = arrayBufferToBase64(credentialResp.prfOutput);
        logger.info("PRF output retrieved from login", {
          prfOutputLength: credentialResp.prfOutput.byteLength,
        });
      } else {
        logger.warn("No PRF output in login response - crypto features may not work", {
          email: $formData.email,
        });
      }

      auth.setPasskeyAuthData({
        authenticatorData: authenticatorDataBase64,
        passkeyId,
        email: $formData.email,
        prfOutput: prfOutputBase64,
      });

      // Update UI to show passkey is ready
      $passkeyLoading = "success";
      onEvent({ isHidingSubmit: false });

      const isValid = await form.validateForm();
      if (isValid) {
        form.submit();
      }
    }
  };

  const { form: formData, enhance } = form;
  const passkeyLoading: Writable<PasskeyState> = writable("initial");
</script>

<Form.Root {formId} {enhance}>
  <Form.Field {form} name="type" class="hidden">
    <Form.Control>
      {#snippet children({ props })}
        <Input {...props} bind:value={$formData.type} type="text" />
      {/snippet}
    </Form.Control>
  </Form.Field>
  <Form.Field {form} name="email">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>{m["form.email"]()}</Form.Label>
        <Input {...props} bind:value={$formData.email} type="email" />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>
  {#if $formData.type === "passphrase"}
    <Form.Field {form} name="passphrase">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m["form.passphrase"]()}</Form.Label>
          <Input
            {...props}
            bind:value={$formData.passphrase}
            type="password"
            minlength={30}
            maxlength={100}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
      <Text style="xs" color="medium" class="mt-1 ml-1 leading-none">
        {m["login.or"]()}
        <Button variant="link" size="xs" onclick={onToggle} class="text-inherit">
          {m["login.usePasskey"]()}
        </Button>
      </Text>
    </Form.Field>
  {/if}
  {#if $formData.type === "passkey"}
    <div>
      <Form.Field {form} name="id" class="hidden">
        <Form.Control>
          {#snippet children({ props })}
            <Input {...props} bind:value={$formData.id} type="hidden" />
          {/snippet}
        </Form.Control>
      </Form.Field>
      <Form.Field {form} name="authenticatorDataBase64" class="hidden">
        <Form.Control>
          {#snippet children({ props })}
            <Input {...props} bind:value={$formData.authenticatorDataBase64} type="hidden" />
          {/snippet}
        </Form.Control>
      </Form.Field>
      <Form.Field {form} name="clientDataBase64" class="hidden">
        <Form.Control>
          {#snippet children({ props })}
            <Input {...props} bind:value={$formData.clientDataBase64} type="hidden" />
          {/snippet}
        </Form.Control>
      </Form.Field>
      <Form.Field {form} name="signatureBase64" class="hidden">
        <Form.Control>
          {#snippet children({ props })}
            <Input {...props} bind:value={$formData.signatureBase64} type="hidden" />
          {/snippet}
        </Form.Control>
      </Form.Field>
      <Label class="mb-2">{m["form.passkey"]()}</Label>
      <Passkey.State state={$passkeyLoading} onclick={onSetPasskey} />
      <Text style="xs" color="medium" class="mt-1 ml-1 leading-none">
        {m["login.or"]()}
        <Button variant="link" size="xs" onclick={onToggle} class="text-inherit">
          {m["login.usePassphrase"]()}
        </Button>
      </Text>
    </div>
  {/if}
</Form.Root>
