<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import EmptyState from "#lib/components/templates/empty-state/center-state.svelte";
  import { List, ListItem } from "#lib/components/templates/list/index.ts";
  import { LoadingList } from "#lib/components/templates/loading/index.ts";
  import { PageHeadline } from "#lib/components/templates/page-headline/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import {
    closeDialog,
    openDialog,
    ResponsiveDialog,
  } from "#lib/components/ui/responsive-dialog/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import type { RedactedPasskeyHydrated } from "#lib/types/passkeys.ts";
  import { toDisplayDateTime } from "#lib/utils/datetime.ts";
  import { invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { getLocalTimeZone } from "@internationalized/date";
  import { Key, OctagonX, Pen, PlusIcon, Trash2 } from "@lucide/svelte";
  import { AddPasskeyForm } from "./(components)/add-passkey-form";
  import { DeletePasskeyForm } from "./(components)/delete-passkey-form";
  import { EditPasskeyForm } from "./(components)/edit-passkey-form";

  const { data } = $props();
  let curItem: RedactedPasskeyHydrated | null = $state(null);
</script>

<svelte:head>
  <title>{m["account.passkeys.title"]()} - OpenReception</title>
</svelte:head>

<SidebarLayout
  breakcrumbs={[
    {
      label: m["nav.account"](),
      href: ROUTES.DASHBOARD.ACCOUNT.MAIN,
    },
    {
      label: m["account.passkeys.navItem"](),
      href: ROUTES.DASHBOARD.ACCOUNT.PASSKEYS,
    },
  ]}
>
  <MaxPageWidth maxWidth="md" class="flex flex-col gap-6">
    <PageHeadline
      title={m["account.passkeys.title"]()}
      backHref={resolve(ROUTES.DASHBOARD.ACCOUNT.MAIN)}
    />
    {#await data.streamed.list}
      <LoadingList title={m["account.passkeys.list.loading"]()} />
    {:then items}
      <div class="flex flex-col items-start gap-5">
        <ResponsiveDialog
          id="add"
          title={m["account.passkeys.add.title"]()}
          description={m["account.passkeys.add.description"]()}
          triggerHidden={items.length === 0}
        >
          {#snippet triggerLabel()}
            <PlusIcon /> {m["account.passkeys.add.title"]()}
          {/snippet}
          {#if items.length >= 3}
            <EmptyState
              Icon={OctagonX}
              headline={m["account.passkeys.add.maxReached.title"]()}
              description={m["account.passkeys.add.maxReached.description"]()}
            />
          {:else}
            <AddPasskeyForm />
          {/if}
        </ResponsiveDialog>

        {#if items.length > 0}
          <List>
            {#each items as item (item.id)}
              <ListItem
                fallbackImage={Key}
                title={item.deviceName || m["account.passkeys.list.unnamedPasskey"]()}
                description={`${m["account.passkeys.list.createdAt"]({
                  createdAt: item.createdAt
                    ? toDisplayDateTime(item.createdAt, {
                        year: "numeric",
                        month: "numeric",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: getLocalTimeZone(),
                      })
                    : m["unknown"](),
                })} ${m["account.passkeys.list.lastUsedAt"]({
                  lastUsedAt: item.lastUsedAt
                    ? toDisplayDateTime(item.lastUsedAt, {
                        year: "numeric",
                        month: "numeric",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: getLocalTimeZone(),
                      })
                    : m["never"](),
                })}`}
                actions={[
                  {
                    type: "action",
                    icon: Pen,
                    label: m["edit"](),
                    isMainAction: true,
                    onClick: () => {
                      curItem = item;
                      openDialog("edit");
                    },
                  },
                  {
                    type: "divider",
                  },
                  {
                    type: "action",
                    icon: Trash2,
                    label: m["delete"](),
                    isDestructive: true,
                    isDisabled: data.passkeyId === item.id || items.lenght <= 1,
                    onClick: () => {
                      curItem = item;
                      openDialog("delete");
                    },
                  },
                ]}
                badges={data.passkeyId === item.id
                  ? [
                      {
                        label: m["account.passkeys.list.current"](),
                        variant: "outline",
                      },
                    ]
                  : undefined}
              />
            {/each}
          </List>
          <ResponsiveDialog
            id="edit"
            title={m["account.passkeys.edit.title"]()}
            description={m["account.passkeys.edit.description"]()}
            triggerHidden={true}
          >
            {#if curItem}
              <EditPasskeyForm
                entity={curItem}
                done={() => {
                  closeDialog("edit");
                  curItem = null;
                }}
              />
            {/if}
          </ResponsiveDialog>
          <ResponsiveDialog
            id="delete"
            title={m["account.passkeys.delete.title"]()}
            triggerHidden={true}
          >
            {#if curItem}
              <DeletePasskeyForm
                id={curItem.id}
                deviceName={curItem.deviceName || ""}
                done={() => {
                  curItem = null;
                  invalidate("app:account-passkeys");
                }}
              />
            {/if}
          </ResponsiveDialog>
        {:else}
          <div class="flex w-full flex-col items-center">
            <EmptyState
              Icon={Key}
              headline={m["account.passkeys.list.empty.title"]()}
              description={m["account.passkeys.list.empty.description"]()}
            />
            <Button size="lg" onclick={() => openDialog("add")}>
              <PlusIcon />
              {m["account.passkeys.add.title"]()}
            </Button>
          </div>
        {/if}
      </div>
    {/await}
  </MaxPageWidth>
</SidebarLayout>
