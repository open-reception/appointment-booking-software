<script lang="ts">
  import { page } from "$app/state";
  import { m } from "$i18n/messages.js";
  import CheckboxWithLabel from "#lib/components/ui/checkbox-with-label/checkbox-with-label.svelte";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import * as Select from "#lib/components/ui/select/index.ts";
  import { TENANT_FEATURE_FLAGS } from "#lib/const/tenants.ts";
  import { ERRORS } from "#lib/errors.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { toast } from "svelte-sonner";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client as zodClient } from "sveltekit-superforms/adapters";
  import { formSchema } from ".";

  let { done }: { done: () => void } = $props();

  const form = superForm(
    {
      shortName: "",
      domain: "",
      features: [] as string[],
      inviteAdmin: false,
      email: "",
    },
    {
      dataType: "json",
      validators: zodClient(formSchema),
      onResult: async (event) => {
        auth.refreshLastActive();
        if (event.result.type === "success") {
          toast.success(m["tenants.add.success"]());
          done();
        } else if (event.result.type === "failure") {
          switch (event.result.data?.error) {
            case ERRORS.USERS.EMAIL_EXISTS:
              toast.error(m["tenants.add.errors.emailTaken"]());
              break;
            case ERRORS.TENANTS.NAME_EXISTS:
              toast.error(m["tenants.add.errors.nameTaken"]());
              break;
            default:
              toast.error(m["tenants.add.errors.unknown"]());
          }
        }
        isSubmitting = false;
      },
      onSubmit: () => (isSubmitting = true),
    },
  );

  let isSubmitting = $state(false);

  const { form: formData, enhance } = form;
</script>

<Form.Root {enhance} action="?/add">
  <Form.Field {form} name="shortName">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>{m["form.name"]()}</Form.Label>
        <Input {...props} bind:value={$formData.shortName} type="text" autocomplete="off" />
      {/snippet}
    </Form.Control>
    <Form.Description>
      {m["tenants.add.name.description"]({
        domain:
          $formData.shortName.length < 2
            ? ""
            : `${$formData.shortName}.${window.location.hostname}`,
      })}
    </Form.Description>
    <Form.FieldErrors />
  </Form.Field>
  {#if page.data.streamed.hasFeatureFlags && Object.keys(TENANT_FEATURE_FLAGS).length > 0}
    <Form.Field {form} name="features">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m["tenants.add.features.title"]()}</Form.Label>
          <Select.Root
            type="multiple"
            bind:value={$formData.features}
            name={props.name}
            onValueChange={(v) => ($formData.features = v)}
          >
            <Select.Trigger {...props} class="w-full">
              {$formData.features.length > 0
                ? $formData.features
                    .map((id) => Object.keys(TENANT_FEATURE_FLAGS).find((x) => x === id))
                    .join(", ")
                : m["tenants.add.features.placeholder"]()}
            </Select.Trigger>
            <Select.Content>
              {#each Object.keys(TENANT_FEATURE_FLAGS) as feature (feature)}
                <Select.Item value={feature}>{feature}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>
  {/if}
  <Form.Field {form} name="domain">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>{m["form.domain"]()}</Form.Label>
        <Input {...props} bind:value={$formData.domain} type="text" autocomplete="off" />
      {/snippet}
    </Form.Control>
    <Form.Description>
      {m["tenants.add.domain.description"]()}
    </Form.Description>
    <Form.FieldErrors />
  </Form.Field>
  <Form.Field {form} name="inviteAdmin">
    <Form.Control>
      {#snippet children({ props })}
        <CheckboxWithLabel
          {...props}
          bind:value={$formData.inviteAdmin}
          label={m["tenants.add.invite.title"]()}
          onCheckedChange={(v) => {
            $formData.inviteAdmin = v;
            if (!v) {
              $formData.email = "";
            }
          }}
        />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>
  {#if $formData.inviteAdmin === true}
    <Form.Field {form} name="email">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m["form.email"]()}</Form.Label>
          <Input {...props} bind:value={$formData.email} type="email" autocomplete="email" />
        {/snippet}
      </Form.Control>
      <Form.Description>
        {m["tenants.add.email.description"]()}
      </Form.Description>
      <Form.FieldErrors />
    </Form.Field>
  {/if}
  <div class="mt-6 flex flex-col gap-4">
    <!-- <Text style="sm" class="text-muted-foreground px-5 text-center font-normal">
      {m["seeDocsForHelp"]()}
    </Text> -->
    <Form.Button size="lg" type="submit" isLoading={isSubmitting} disabled={isSubmitting}>
      {m["tenants.add.action"]()}
    </Form.Button>
  </div>
</Form.Root>
