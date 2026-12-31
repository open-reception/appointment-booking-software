<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.ts";
  import { type Props } from "#lib/components/ui/button/index.ts";

  let { ref = $bindable(null), ...restProps }: Props = $props();
</script>

<Button bind:ref type="submit" {...restProps} />
