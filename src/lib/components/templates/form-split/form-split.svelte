<script lang="ts">
  import { Headline, Text } from "#lib/components/ui/typography/index.ts";
  import { cn } from "#lib/utils.ts";
  import type { Snippet } from "svelte";

  let {
    title,
    description,
    hint,
    class: className,
    children,
  }: {
    title: string;
    description: string;
    hint?: Snippet;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<div class={cn("flex flex-col gap-3 md:grid md:grid-cols-3 md:gap-20", className)}>
  <div>
    <Headline style="h4" level="h3" class="mb-0">
      {title}
    </Headline>
    {#if description}
      <Text style="sm" class="text-muted-foreground font-normal">
        {description}
      </Text>
    {/if}
    {#if hint}
      <div class="mt-4">
        {@render hint?.()}
      </div>
    {/if}
  </div>
  <div class="col-span-2 mt-2">
    {@render children?.()}
  </div>
</div>
