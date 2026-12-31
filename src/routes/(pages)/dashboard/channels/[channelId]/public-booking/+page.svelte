<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import { LoadingDetail } from "#lib/components/templates/loading/index.ts";
  import { PageHeadline } from "#lib/components/templates/page-headline/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { type TChannelWithFullAgents } from "#lib/types/channel.ts";
  import { getCurrentTranslation } from "#lib/utils/localizations.ts";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import ChannelNotFound from "../(components)/channel-not-found.svelte";
  import {
    EditChannelFormDeadlines,
    EditChannelFormPublicBooking,
  } from "../../(components)/edit-channel-form";

  let { data } = $props();

  let channel: TChannelWithFullAgents | undefined = $state(undefined);

  $effect(() => {
    data.streamed.channel.then((c: TChannelWithFullAgents | undefined) => {
      channel = c;
    });
  });
</script>

<svelte:head>
  <title>{m["channels.title"]()} - OpenReception</title>
</svelte:head>

<SidebarLayout
  breakcrumbs={[
    {
      label: m["nav.channels"](),
      href: ROUTES.DASHBOARD.CHANNELS,
    },
    {
      label: channel ? getCurrentTranslation(channel?.names ?? {}) : "...",
      href: page.params.channelId
        ? resolve(ROUTES.DASHBOARD.CHANNEL, { channelId: page.params.channelId as string })
        : "#",
    },
    {
      label: m["channels.edit.publicBooking.title"](),
      href: page.params.channelId
        ? resolve(ROUTES.DASHBOARD.CHANNEL_PUBLIC_BOOKING, {
            channelId: page.params.channelId as string,
          })
        : "#",
    },
  ]}
>
  <MaxPageWidth maxWidth="lg" class="flex flex-col gap-6">
    {#await data.streamed.channel}
      <LoadingDetail title={m["channels.loadingDetail"]()} />
    {:then channel}
      {#if channel}
        <PageHeadline
          title={`${m["channels.edit.title"]()}: ${m["channels.edit.publicBooking.title"]()}`}
          description={getCurrentTranslation(channel?.names ?? {})}
          backHref={page.params.channelId
            ? resolve(ROUTES.DASHBOARD.CHANNEL, {
                channelId: page.params.channelId as string,
              })
            : "#"}
        />
        <EditChannelFormPublicBooking entity={channel} />
        <EditChannelFormDeadlines entity={channel} />
      {:else}
        <ChannelNotFound />
      {/if}
    {/await}
  </MaxPageWidth>
</SidebarLayout>
