<script lang="ts">
  import { m } from "#i18n/messages.js";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import type { TTenant } from "#lib/types/tenant.ts";
  import { toast } from "svelte-sonner";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client as zodClient } from "sveltekit-superforms/adapters";
  import { z } from "zod";
  import { formSchema } from ".";
  import { auth } from "#lib/stores/auth.ts";
  import { CenterState } from "#lib/components/templates/empty-state/index.ts";
  import StopIcon from "@lucide/svelte/icons/octagon-x";
  import { InlineCode } from "#lib/components/ui/inline-code/index.ts";
  import { TranslationWithComponent } from "#lib/components/ui/translation-with-component/index.ts";

  let { entity, done }: { entity: TTenant; done: () => void } = $props();

  // svelte-ignore state_referenced_locally
  const form = superForm(
    { id: entity.id, shortname: "" },
    {
      validators: zodClient(
        formSchema.merge(
          z.object({
            shortname: z.string().refine((val) => val === entity.shortName, {
              message: m["form.errors.deleteConfirmation"]({
                expectedValue: entity.shortName,
              }),
            }),
          }),
        ),
      ),
      onResult: async (event) => {
        auth.refreshLastActive();
        if (event.result.type === "success") {
          toast.success(m["tenants.delete.success"]());
          done();
        } else if (event.result.type === "failure") {
          toast.error(m["tenants.delete.error"]());
        }
        isSubmitting = false;
      },
      onSubmit: () => (isSubmitting = true),
    },
  );

  let isSubmitting = $state(false);

  const { form: formData, enhance } = form;
</script>

{#if $auth.user?.tenantId === entity.id}
  <CenterState
    headline={m["tenants.delete.unavailable.title"]()}
    description={m["tenants.delete.unavailable.description"]()}
    Icon={StopIcon}
    size="sm"
  />
{:else}
  <Form.Root {enhance} action="?/delete">
    <Text style="sm" class="text-muted-foreground -mt-2 font-normal">
      <TranslationWithComponent
        translation={m["tenants.delete.description"]({ name: "{name}" })}
        interpolations={[{ param: "{name}", value: entity.shortName, snippet: inlineCode }]}
      />
    </Text>
    <Form.Field {form} name="shortname">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m["form.name"]()}</Form.Label>
          <Input {...props} bind:value={$formData.shortname} type="text" autocomplete="off" />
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
        {m["tenants.delete.action"]()}
      </Form.Button>
    </div>
  </Form.Root>
{/if}

{#snippet inlineCode(value: string | number)}
  <InlineCode>{value}</InlineCode>
{/snippet}
