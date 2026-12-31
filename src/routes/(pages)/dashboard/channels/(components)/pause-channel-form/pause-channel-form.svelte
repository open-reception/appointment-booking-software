<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { Checkbox } from "#lib/components/ui/checkbox/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { InlineCode } from "#lib/components/ui/inline-code/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { TranslationWithComponent } from "#lib/components/ui/translation-with-component/index.ts";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { auth } from "#lib/stores/auth.ts";
  import type { TChannelWithFullAgents } from "#lib/types/channel.ts";
  import { getCurrentTranslation } from "#lib/utils/localizations.ts";
  import { untrack } from "svelte";
  import { toast } from "svelte-sonner";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client as zodClient } from "sveltekit-superforms/adapters";
  import { formSchema } from ".";
  import { resolve } from "$app/paths";

  let { entity, done }: { entity: TChannelWithFullAgents; done: () => void } = $props();

  const form = superForm(
    untrack(() => ({ id: entity.id, pause: !entity.pause })),
    {
      validators: zodClient(formSchema),
      onResult: async (event) => {
        auth.refreshLastActive();
        if (event.result.type === "success") {
          toast.success(
            $formData.pause ? m["channels.pause.success"]() : m["channels.unpause.success"](),
          );
          done();
        } else if (event.result.type === "failure") {
          toast.error(
            $formData.pause ? m["channels.pause.error"]() : m["channels.unpause.error"](),
          );
        }
        isSubmitting = false;
      },
      onSubmit: () => (isSubmitting = true),
    },
  );

  let isSubmitting = $state(false);

  const { form: formData, enhance } = form;
</script>

<Form.Root {enhance} action={`${resolve(ROUTES.DASHBOARD.CHANNELS)}?/pause`}>
  <Text style="sm" class="text-muted-foreground -mt-2 font-normal">
    <TranslationWithComponent
      translation={$formData.pause
        ? m["channels.pause.description"]({ name: "{name}" })
        : m["channels.unpause.description"]({ name: "{name}" })}
      interpolations={[
        { param: "{name}", value: getCurrentTranslation(entity.names), snippet: inlineCode },
      ]}
    />
  </Text>
  <Form.Field {form} name="id" class="hidden">
    <Form.Control>
      {#snippet children({ props })}
        <Input {...props} bind:value={$formData.id} type="hidden" />
      {/snippet}
    </Form.Control>
  </Form.Field>
  <Form.Field {form} name="pause" class="hidden">
    <Form.Control>
      {#snippet children({ props })}
        <Checkbox {...props} bind:checked={$formData.pause} />
      {/snippet}
    </Form.Control>
  </Form.Field>

  <div class="mt-6 flex flex-col gap-4">
    <Form.Button size="lg" type="submit" isLoading={isSubmitting} disabled={isSubmitting}>
      {$formData.pause ? m["channels.pause.action"]() : m["channels.unpause.action"]()}
    </Form.Button>
  </div>
</Form.Root>

{#snippet inlineCode(value: string | number)}
  <InlineCode>{value}</InlineCode>
{/snippet}
