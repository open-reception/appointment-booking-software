<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { m } from "#i18n/messages.js";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.ts";
  import * as Sidebar from "#lib/components/ui/sidebar/index.ts";
  import { useSidebar } from "#lib/components/ui/sidebar/index.ts";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { tenants } from "#lib/stores/tenants.ts";
  import { cn } from "#lib/utils.ts";
  import { PlugZap } from "@lucide/svelte";
  import ChevronsUpDownIcon from "@lucide/svelte/icons/chevrons-up-down";
  import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
  import UnknownTenantIcon from "@lucide/svelte/icons/landmark";
  import Loader from "@lucide/svelte/icons/loader-2";
  import UnplugIcon from "@lucide/svelte/icons/unplug";

  const sidebar = useSidebar();

  const maxTenantsToShow = 5;
  let activeTenantId = $derived($auth.user?.tenantId);
  let activeTenant = $derived($tenants.tenants.find((t) => t.id === activeTenantId));
  let tenantList = $derived(
    $tenants.tenants.sort((a, b) => {
      if (a.id === activeTenantId) return -1;
      if (b.id === activeTenantId) return 1;
      return 0;
    }),
  );
</script>

<Sidebar.Menu>
  {#if $tenants.isLoading}
    <div class="@container">
      <Sidebar.MenuItem
        class={cn(
          "bg-sidebar-accent flex h-8 items-center justify-center rounded-md @[50px]:h-12 @[50px]:justify-start @[50px]:px-4",
        )}
      >
        <div class="flex items-center">
          <Loader class="size-4 animate-spin" strokeWidth={1} />
        </div>
      </Sidebar.MenuItem>
    </div>
  {:else}
    <Sidebar.MenuItem>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          {#snippet child({ props })}
            <Sidebar.MenuButton
              {...props}
              size="lg"
              class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div
                class="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg"
              >
                {#if activeTenant}
                  {#if activeTenant.logo}
                    <img
                      src={activeTenant.logo}
                      alt={activeTenant.shortName}
                      class="border-dark h-full w-full rounded-md border object-cover object-center"
                      loading="lazy"
                    />
                  {:else}
                    <UnknownTenantIcon class="size-4" />
                  {/if}
                {:else}
                  <UnplugIcon class="size-4" />
                {/if}
              </div>
              <div class="grid flex-1 text-left text-sm leading-tight">
                {#if activeTenant}
                  <Text style="md" class="truncate font-medium">
                    {activeTenant.shortName}
                  </Text>
                  <Text style="xs" class="truncate">
                    {activeTenant.domain}
                  </Text>
                {:else}
                  <Text style="md" class="truncate font-medium">
                    {m["nav.noTenantSelected.title"]()}
                  </Text>
                  <Text style="xs" class="truncate">
                    {m["nav.noTenantSelected.description"]()}
                  </Text>
                {/if}
              </div>
              <ChevronsUpDownIcon class="ml-auto" />
            </Sidebar.MenuButton>
          {/snippet}
        </DropdownMenu.Trigger>
        {#if $tenants?.tenants.length > 0}
          <DropdownMenu.Content
            class="w-(--bits-dropdown-menu-anchor-width) min-w-56 rounded-lg"
            align="start"
            side={sidebar.isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenu.Label class="text-muted-foreground text-xs">
              {m["nav.tenants"]()}
            </DropdownMenu.Label>
            {#each tenantList.slice(0, maxTenantsToShow) as tenant (tenant.id)}
              <DropdownMenu.Item
                onSelect={() => tenants.setCurrentTenant(tenant.id)}
                class="justify-between gap-2 p-2"
              >
                <div class="flex items-center gap-2">
                  <div class="flex size-6 items-center justify-center rounded-md border">
                    {#if tenant.logo}
                      <img
                        src={tenant.logo}
                        alt={tenant.shortName}
                        class="border-dark h-full w-full rounded-sm border object-cover object-center"
                        loading="lazy"
                      />
                    {:else}
                      <UnknownTenantIcon class="size-3.5 shrink-0" />
                    {/if}
                  </div>
                  {tenant.shortName}
                </div>
                {#if tenant.id === activeTenantId}
                  <PlugZap />
                {/if}
              </DropdownMenu.Item>
            {/each}
            {#if tenantList.length > maxTenantsToShow}
              <DropdownMenu.Separator />
              <DropdownMenu.Item
                class="gap-2 p-2"
                onclick={() => goto(resolve(ROUTES.DASHBOARD.TENANTS))}
              >
                <div
                  class="flex size-6 items-center justify-center rounded-md border bg-transparent"
                >
                  <EllipsisIcon class="size-4" />
                </div>
                <div class="text-muted-foreground font-medium">{m["tenants.allTenants"]()}</div>
              </DropdownMenu.Item>
            {/if}
            <!-- {#if activeTenant}
          Will be available once the api supports unplugging a tenant
          <DropdownMenu.Separator />
          <DropdownMenu.Item class="gap-2 p-2" onclick={() => tenants.setCurrentTenant(null)}>
            <div class="flex size-6 items-center justify-center rounded-md border bg-transparent">
              <UnplugIcon class="size-4" />
              </div>
              <div class="text-muted-foreground font-medium">{m["tenants.unselectTenant"]()}</div>
              </DropdownMenu.Item>
              {/if} -->
          </DropdownMenu.Content>
        {/if}
      </DropdownMenu.Root>
    </Sidebar.MenuItem>
  {/if}
</Sidebar.Menu>
