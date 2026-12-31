<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import EmptyState from "#lib/components/templates/empty-state/center-state.svelte";
  import { List, ListItem } from "#lib/components/templates/list/index.ts";
  import { LoadingList } from "#lib/components/templates/loading/index.ts";
  import { type BadgeVariant } from "#lib/components/ui/badge/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import {
    ResponsiveDialog,
    closeDialog,
    openDialog,
  } from "#lib/components/ui/responsive-dialog/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { channels } from "#lib/stores/channels.ts";
  import { tenants } from "#lib/stores/tenants.ts";
  import { type TChannelWithFullAgents } from "#lib/types/channel.ts";
  import { getCurrentTranslation } from "#lib/utils/localizations.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import PauseIcon from "@lucide/svelte/icons/pause";
  import EditIcon from "@lucide/svelte/icons/pencil";
  import PlayIcon from "@lucide/svelte/icons/play";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import UnknownItemIcon from "@lucide/svelte/icons/split";
  import DeleteIcon from "@lucide/svelte/icons/trash-2";
  import { onMount } from "svelte";
  import { AddChannelForm } from "./(components)/add-channel-form";
  import ChannelColor from "./(components)/channel-color.svelte";
  import DeleteChannelForm from "./(components)/delete-channel-form/delete-channel-form.svelte";
  import { PauseChannelForm } from "./(components)/pause-channel-form";

  const { data } = $props();
  let curItem: TChannelWithFullAgents | null = $state(null);

  onMount(() => {
    if (page.state.action === "add") {
      openDialog("add");
      goto(resolve(ROUTES.DASHBOARD.CHANNELS), {
        shallow: true,
        replace: true,
        state: {},
      });
    }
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
  ]}
>
  <MaxPageWidth maxWidth="lg">
    {#await data.streamed.list as TChannelWithFullAgents[]}
      <LoadingList title={m["channels.loading"]()} />
    {:then items}
      <div class="flex flex-col items-start gap-5">
        <ResponsiveDialog
          id="add"
          title={m["channels.add.title"]()}
          description={m["channels.add.description"]()}
          triggerHidden={items.length === 0}
        >
          {#snippet triggerLabel()}
            <PlusIcon /> {m["channels.add.title"]()}
          {/snippet}
          <AddChannelForm
            done={() => {
              tenants.reload();
              channels.load();
              closeDialog("add");
            }}
          />
        </ResponsiveDialog>
        {#if items.length > 0}
          <List>
            {#each items as item (item.id)}
              {@const name = getCurrentTranslation(item.names)}
              <ListItem
                title={name}
                description={item.agents.map((a) => a.name).join(", ")}
                actions={[
                  {
                    type: "action",
                    icon: EditIcon,
                    label: m["edit"](),
                    isMainAction: true,
                    onClick: () => {
                      if (item.id) {
                        goto(
                          resolve(ROUTES.DASHBOARD.CHANNEL, {
                            channelId: item.id,
                          }),
                        );
                      }
                    },
                  },
                  {
                    type: "action",
                    icon: item.pause ? PlayIcon : PauseIcon,
                    label: item.pause ? m["unpause"]() : m["pause"](),
                    onClick: () => {
                      curItem = item;
                      openDialog("pause");
                    },
                  },
                  {
                    type: "divider",
                  },
                  {
                    type: "action",
                    icon: DeleteIcon,
                    label: m["delete"](),
                    isDestructive: true,
                    onClick: () => {
                      curItem = item;
                      openDialog("delete");
                    },
                  },
                ]}
                badges={[
                  ...(item.pause
                    ? [
                        {
                          label: m["channels.list.badges.paused"](),
                          variant: "outline" as BadgeVariant,
                        },
                      ]
                    : []),
                  ...(item.agents.length === 0 || item.slotTemplates.length === 0
                    ? [
                        {
                          label: m["channels.list.badges.incomplete"](),
                          variant: "destructive" as BadgeVariant,
                        },
                      ]
                    : []),
                ]}
              >
                {#snippet image()}
                  <ChannelColor entity={item} />
                {/snippet}
                {name}
              </ListItem>
            {/each}
          </List>
          {#if curItem}
            <ResponsiveDialog
              id="pause"
              title={curItem?.pause ? m["channels.unpause.title"]() : m["channels.pause.title"]()}
              triggerHidden={true}
            >
              <PauseChannelForm
                entity={curItem}
                done={() => {
                  closeDialog("pause");
                  curItem = null;
                  tenants.reload();
                  channels.load();
                }}
              />
            </ResponsiveDialog>
          {/if}
          <ResponsiveDialog id="delete" title={m["channels.delete.title"]()} triggerHidden={true}>
            {#if curItem}
              <DeleteChannelForm
                entity={curItem}
                done={() => {
                  tenants.reload();
                  channels.load();
                  closeDialog("delete");
                  curItem = null;
                }}
              />
            {/if}
          </ResponsiveDialog>
        {:else}
          <div class="flex w-full flex-col items-center">
            <EmptyState
              Icon={UnknownItemIcon}
              headline={m["channels.empty.title"]()}
              description={m["channels.empty.description"]()}
            />
            <Button size="lg" onclick={() => openDialog("add")}>
              <PlusIcon />
              {m["channels.add.title"]()}
            </Button>
          </div>
        {/if}
      </div>
    {/await}
  </MaxPageWidth>
</SidebarLayout>
