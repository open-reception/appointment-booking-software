<script lang="ts">
  import { m } from "$i18n/messages.js";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { InputCroppedImageBlob } from "#lib/components/ui/input-cropped-image-blob/index.ts";
  import { LanguageTabs } from "#lib/components/ui/language-tabs/index.ts";
  import { Textarea } from "#lib/components/ui/textarea/index.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { tenants } from "#lib/stores/tenants.ts";
  import type { TAgent } from "#lib/types/agent.ts";
  import ItemIcon from "@lucide/svelte/icons/user-star";
  import { toast } from "svelte-sonner";
  import { get } from "svelte/store";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client as zodClient } from "sveltekit-superforms/adapters";
  import { formSchema } from ".";

  let { entity, done }: { entity: TAgent; done: () => void } = $props();

  const tenantLocales = get(tenants).currentTenant?.languages ?? [];

  // svelte-ignore state_referenced_locally
  const form = superForm(
    $state.snapshot({
      id: entity.id,
      name: entity.name,
      descriptions: tenantLocales.reduce(
        (acc, locale) => ({ ...acc, [locale]: entity.descriptions[locale] ?? "" }),
        {} as { [key: string]: string },
      ),
      image: entity.image ?? "",
    }),
    {
      dataType: "json",
      validators: zodClient(formSchema),
      onResult: async (event) => {
        auth.refreshLastActive();
        if (event.result.type === "success") {
          toast.success(m["agents.edit.success"]());
          done();
        } else if (event.result.type === "failure") {
          toast.error(m["agents.edit.error"]());
        }
        isSubmitting = false;
      },
      onSubmit: () => (isSubmitting = true),
    },
  );

  let isSubmitting = $state(false);

  const { form: formData, enhance } = form;
</script>

<Form.Root {enhance} action="?/edit">
  <Form.Field {form} name="name">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>{m["form.name"]()}</Form.Label>
        <Input {...props} bind:value={$formData.name} type="text" autocomplete="off" />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>
  <LanguageTabs showSeparator={true}>
    {#snippet children({ locale })}
      <Form.Field {form} name={`descriptions.${locale}`}>
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>{m["agents.add.fields.description.title"]()}</Form.Label>
            <Textarea {...props} bind:value={$formData.descriptions[locale]} maxlength={200} />
          {/snippet}
        </Form.Control>
        <Form.Description>{m["agents.add.fields.description.description"]()}</Form.Description>
        <Form.FieldErrors />
      </Form.Field>
    {/snippet}
  </LanguageTabs>
  <Form.Field {form} name="image">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>{m["agents.add.fields.image.title"]()}</Form.Label>
        <InputCroppedImageBlob {...props} bind:value={$formData.image} FallbackIcon={ItemIcon} />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>
  <Form.Field {form} name="id" class="hidden">
    <Form.Control>
      {#snippet children({ props })}
        <Input {...props} bind:value={$formData.id} type="hidden" />
      {/snippet}
    </Form.Control>
  </Form.Field>

  <div class="mt-6 flex flex-col gap-4">
    <Form.Button size="lg" type="submit" isLoading={isSubmitting} disabled={isSubmitting}>
      {m["agents.edit.action"]()}
    </Form.Button>
  </div>
</Form.Root>
