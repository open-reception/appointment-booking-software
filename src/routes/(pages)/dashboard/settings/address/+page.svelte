<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import { LoadingDetail } from "#lib/components/templates/loading/index.ts";
  import { PageHeadline } from "#lib/components/templates/page-headline/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { resolve } from "$app/paths";
  import { EditSettingsFormAddress } from "../(components)/edit-settings-form";

  let { data } = $props();
</script>

<svelte:head>
  <title>{m["settings.title"]()}: {m["settings.address.title"]()} - OpenReception</title>
</svelte:head>

<SidebarLayout
  breakcrumbs={[
    {
      label: m["nav.settings"](),
      href: ROUTES.DASHBOARD.SETTINGS.MAIN,
    },
    {
      label: m["settings.address.title"](),
      href: ROUTES.DASHBOARD.SETTINGS.ADDRESS,
    },
  ]}
>
  <MaxPageWidth maxWidth="lg" class="flex flex-col gap-6">
    {#await data.streamed.item}
      <LoadingDetail title={m["settings.loading"]()} />
    {:then item}
      {#if item}
        <PageHeadline
          title={m["settings.address.title"]()}
          description={m["settings.address.description"]()}
          backHref={resolve(ROUTES.DASHBOARD.SETTINGS.MAIN)}
        />
        <EditSettingsFormAddress entity={item} />
      {/if}
    {/await}
  </MaxPageWidth>
</SidebarLayout>
