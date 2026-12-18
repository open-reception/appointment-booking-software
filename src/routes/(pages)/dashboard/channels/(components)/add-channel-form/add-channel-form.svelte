<script lang="ts">
  import { m } from "$i18n/messages.js";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { LanguageTabs } from "#lib/components/ui/language-tabs/index.ts";
  import { Textarea } from "#lib/components/ui/textarea/index.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { tenants } from "#lib/stores/tenants.ts";
  import { toast } from "svelte-sonner";
  import { get } from "svelte/store";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client as zodClient } from "sveltekit-superforms/adapters";
  import { formSchema } from "./schema";
  import { Text } from "#lib/components/ui/typography/index.ts";

  let { done }: { done: () => void } = $props();

  const tenantLocales = get(tenants).currentTenant?.languages ?? [];
  const form = superForm(
    {
      names: tenantLocales.reduce(
        (acc, locale) => ({ ...acc, [locale]: "" }),
        {} as { [key: string]: string },
      ),
      descriptions: tenantLocales.reduce(
        (acc, locale) => ({ ...acc, [locale]: "" }),
        {} as { [key: string]: string },
      ),
      agentIds: [] as string[],
      staffIds: [] as string[],
      isPublic: true,
      requiresConfirmation: false,
      slotTemplates: [],
      paused: true,
    },
    {
      dataType: "json",
      validators: zodClient(formSchema),
      onResult: async (event) => {
        auth.refreshLastActive();
        if (event.result.type === "success") {
          toast.success(m["channels.add.success"]());
          done();
        } else if (event.result.type === "failure") {
          toast.error(m["channels.add.errors.unknown"]());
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
  <LanguageTabs>
    {#snippet children({ locale })}
      <Form.Field {form} name={`names.${locale}`}>
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>{m["channels.add.fields.name.title"]()}</Form.Label>
            <Input
              {...props}
              bind:value={$formData.names[locale]}
              minlength={2}
              maxlength={50}
              autocomplete="off"
            />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>
      <Form.Field {form} name={`descriptions.${locale}`}>
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>{m["channels.add.fields.description.title"]()}</Form.Label>
            <Textarea {...props} bind:value={$formData.descriptions[locale]} maxlength={1000} />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>
    {/snippet}
  </LanguageTabs>
  <div class="mt-6 flex flex-col gap-4">
    <Text style="xs" class="text-muted-foreground text-center">
      {m["channels.add.hint"]()}
    </Text>
    <Form.Button size="lg" type="submit" isLoading={isSubmitting} disabled={isSubmitting}>
      {m["channels.add.action"]()}
    </Form.Button>
  </div>
</Form.Root>
