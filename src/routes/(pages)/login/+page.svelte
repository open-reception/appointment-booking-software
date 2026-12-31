<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { CenteredCard } from "#lib/components/layouts/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import type { EventReporter } from "#lib/components/ui/form/form-root.svelte";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { PageWithClaim } from "#lib/components/ui/page/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { resolve } from "$app/paths";
  import LoginForm from "./login-form.svelte";

  const formId = "create-account-form";
  let isHidingSubmit = $state(true);
  let isSubmitting = $state(false);

  const onEvent: EventReporter = (params) => {
    if (params.isSubmitting) {
      isSubmitting = true;
    } else if (params.isSubmitting === false) {
      isSubmitting = false;
    } else if (params.isHidingSubmit === true) {
      isHidingSubmit = true;
    } else if (params.isHidingSubmit === false) {
      isHidingSubmit = false;
    }
  };
</script>

<svelte:head>
  <title>{m["login.title"]()} - OpenReception</title>
</svelte:head>

<PageWithClaim isWithLanguageSwitch>
  {#snippet left()}
    <Button href={resolve(ROUTES.MAIN)} size="sm" variant="link">{m["home"]()}</Button>
  {/snippet}
  <CenteredCard.Root>
    <CenteredCard.Header>
      <CenteredCard.Title>
        {m["login.title"]()}
      </CenteredCard.Title>
      {#if isHidingSubmit}
        <CenteredCard.Description>
          {m["login.description_passkey"]()}
        </CenteredCard.Description>
      {:else}
        <CenteredCard.Description>
          {m["login.description_passphrase"]()}
        </CenteredCard.Description>
      {/if}
    </CenteredCard.Header>
    <CenteredCard.Main>
      <LoginForm {formId} {onEvent} />
    </CenteredCard.Main>
    {#if !isHidingSubmit}
      <CenteredCard.Action>
        <Form.Button
          size="lg"
          class="w-full"
          form={formId}
          isLoading={isSubmitting}
          disabled={isSubmitting}
        >
          {m["login.action"]()}
        </Form.Button>
      </CenteredCard.Action>
    {/if}
  </CenteredCard.Root>
</PageWithClaim>
