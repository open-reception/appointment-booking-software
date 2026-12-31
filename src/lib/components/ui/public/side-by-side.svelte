<script lang="ts">
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { HorizontalPagePadding } from "#lib/components/ui/page/index.ts";
  import { cn } from "#lib/utils.ts";
  import * as Card from "#lib/components/ui/card/index.ts";
  import type { HTMLAttributes } from "svelte/elements";

  let { children, ...restProps }: HTMLAttributes<HTMLDivElement> & {} = $props();
</script>

<HorizontalPagePadding class="py-3 md:flex md:grow md:flex-col md:justify-center">
  <MaxPageWidth maxWidth="lg" class={cn("w-full gap-5 md:flex")} {...restProps}>
    <Card.Root class="bg-muted/40 dark:bg-muted/20 w-full p-1 md:flex md:flex-row md:gap-5">
      {@render children?.()}
    </Card.Root>
  </MaxPageWidth>
</HorizontalPagePadding>
