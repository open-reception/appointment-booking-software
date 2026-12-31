<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import { m } from "#i18n/messages.js";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import EmptyState from "#lib/components/templates/empty-state/center-state.svelte";
  import { List, ListItem } from "#lib/components/templates/list/index.ts";
  import { LoadingList } from "#lib/components/templates/loading/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import {
    ResponsiveDialog,
    closeDialog,
    openDialog,
  } from "#lib/components/ui/responsive-dialog/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { tenants as tenantsStore } from "#lib/stores/tenants.ts";
  import { type TTenant } from "#lib/types/tenant.ts";
  import EditIcon from "@lucide/svelte/icons/pencil";
  import SelectIcon from "@lucide/svelte/icons/plug-zap";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import UnknownItemIcon from "@lucide/svelte/icons/landmark";
  import DeleteIcon from "@lucide/svelte/icons/trash-2";
  import { onMount } from "svelte";
  import { AddTenantForm } from "./(components)/add-tenant-form";
  import DeleteTenantForm from "./(components)/delete-tenant-form/delete-tenant-form.svelte";
  import EditTenantForm from "./(components)/edit-tenant-form/edit-tenant-form.svelte";
  import { GlobeIcon } from "@lucide/svelte";
  import { page } from "$app/state";
  import { resolve } from "$app/paths";

  const { data } = $props();
  let curItem: TTenant | null = $state(null);

  onMount(() => {
    if (page.state.action === "add") {
      openDialog("add");
      goto(resolve(ROUTES.DASHBOARD.TENANTS), {
        shallow: true,
        replace: true,
        state: {},
      });
    }
  });
</script>

<svelte:head>
  <title>{m["tenants.title"]()} - OpenReception</title>
</svelte:head>

<SidebarLayout
  breakcrumbs={[
    {
      label: m["nav.tenants"](),
      href: ROUTES.DASHBOARD.TENANTS,
    },
  ]}
>
  <MaxPageWidth maxWidth="lg">
    {#await data.streamed.list as TTenant[]}
      <LoadingList title={m["tenants.loading"]()} />
    {:then items}
      <div class="flex flex-col items-start gap-5">
        <ResponsiveDialog
          id="add"
          title={m["tenants.add.title"]()}
          description={m["tenants.add.description"]()}
          triggerHidden={items.length === 0}
        >
          {#snippet triggerLabel()}
            <PlusIcon /> {m["tenants.add.title"]()}
          {/snippet}
          <AddTenantForm
            done={() => {
              invalidate(ROUTES.DASHBOARD.TENANTS);
              tenantsStore.reload();
              closeDialog("add");
            }}
          />
        </ResponsiveDialog>

        {#if items.length > 0}
          <List>
            {#each items as item (item.id)}
              <ListItem
                image={item.logo}
                fallbackImage={UnknownItemIcon}
                title={item.shortName}
                description={item.domain}
                actions={[
                  {
                    type: "action",
                    icon: GlobeIcon,
                    label: m["view"](),
                    onClick: () => {
                      window.open(`https://${item.domain}`, "_blank", "noopener,noreferrer");
                    },
                  },
                  {
                    type: "divider",
                  },
                  {
                    type: "action",
                    icon: EditIcon,
                    label: m["edit"](),
                    onClick: () => {
                      curItem = item;
                      openDialog("edit");
                    },
                  },
                  {
                    type: "action",
                    icon: SelectIcon,
                    isMainAction: true,
                    label: m["select"](),
                    onClick: () => tenantsStore.setCurrentTenant(item.id),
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
              >
                {item.shortName}
              </ListItem>
            {/each}
          </List>
          <ResponsiveDialog
            id="edit"
            title={m["tenants.edit.title"]()}
            description={m["tenants.edit.description"]()}
            triggerHidden={true}
          >
            {#if curItem}
              <EditTenantForm
                entity={curItem}
                done={() => {
                  closeDialog("edit");
                  tenantsStore.reload();
                  curItem = null;
                  invalidate(ROUTES.DASHBOARD.TENANTS);
                }}
              />
            {/if}
          </ResponsiveDialog>
          <ResponsiveDialog id="delete" title={m["tenants.delete.title"]()} triggerHidden={true}>
            {#if curItem}
              <DeleteTenantForm
                entity={curItem}
                done={() => {
                  closeDialog("delete");
                  curItem = null;
                  tenantsStore.reload();
                  invalidate(ROUTES.DASHBOARD.TENANTS);
                }}
              />
            {/if}
          </ResponsiveDialog>
        {:else}
          <div class="flex w-full flex-col items-center">
            <EmptyState
              Icon={UnknownItemIcon}
              headline={m["tenants.empty.title"]()}
              description={m["tenants.empty.description"]()}
            />
            <Button size="lg" onclick={() => openDialog("add")}>
              <PlusIcon />
              {m["tenants.add.title"]()}
            </Button>
          </div>
        {/if}
      </div>
    {/await}
  </MaxPageWidth>
</SidebarLayout>
