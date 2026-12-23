<script lang="ts">
  import { m } from "#i18n/messages.js";
  import * as Sidebar from "#lib/components/ui/sidebar/index.js";
  import { Text } from "#lib/components/ui/typography/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { isCurrentSection } from "#lib/utils/routes.ts";
  import { resolve } from "$app/paths";
  import CalendarIcon from "@lucide/svelte/icons/calendar";
  import HomeIcon from "@lucide/svelte/icons/house";
  import ChannelsIcon from "@lucide/svelte/icons/split";
  import TenantsIcon from "@lucide/svelte/icons/tickets";
  import AbsencesIcon from "@lucide/svelte/icons/tree-palm";
  import AgentsIcon from "@lucide/svelte/icons/user-star";
  import type { NavItem } from "..";

  const items: NavItem[] = [
    {
      title: m["nav.home"](),
      routeId: ROUTES.DASHBOARD.MAIN,
      url: resolve(ROUTES.DASHBOARD.MAIN),
      isTenantOnly: false,
      icon: HomeIcon,
      roles: ["GLOBAL_ADMIN", "TENANT_ADMIN", "STAFF"],
    },
    {
      title: m["nav.tenants"](),
      routeId: ROUTES.DASHBOARD.TENANTS,
      url: resolve(ROUTES.DASHBOARD.TENANTS),
      isTenantOnly: false,
      icon: TenantsIcon,
      roles: ["GLOBAL_ADMIN"],
    },
    {
      title: m["nav.calendar"](),
      routeId: ROUTES.DASHBOARD.CALENDAR,
      url: resolve(ROUTES.DASHBOARD.CALENDAR),
      isTenantOnly: true,
      icon: CalendarIcon,
      roles: ["TENANT_ADMIN", "STAFF"],
    },
    {
      title: m["nav.agents"](),
      routeId: ROUTES.DASHBOARD.AGENTS,
      url: resolve(ROUTES.DASHBOARD.AGENTS),
      isTenantOnly: true,
      icon: AgentsIcon,
      roles: ["GLOBAL_ADMIN", "TENANT_ADMIN"],
    },
    {
      title: m["nav.channels"](),
      routeId: ROUTES.DASHBOARD.CHANNELS,
      url: resolve(ROUTES.DASHBOARD.CHANNELS),
      isTenantOnly: true,
      icon: ChannelsIcon,
      roles: ["GLOBAL_ADMIN", "TENANT_ADMIN"],
    },
    {
      title: m["nav.absences"](),
      routeId: ROUTES.DASHBOARD.ABSENCES,
      url: resolve(ROUTES.DASHBOARD.ABSENCES),
      isTenantOnly: true,
      icon: AbsencesIcon,
      roles: ["GLOBAL_ADMIN", "TENANT_ADMIN", "STAFF"],
    },
  ];
</script>

<Sidebar.Group class="gap-1">
  {#each items as item (item.title)}
    {#if item.isTenantOnly === false || $auth.user?.tenantId}
      {#if $auth.user && item.roles.includes($auth.user?.role)}
        <Sidebar.MenuItem>
          <Sidebar.MenuButton isActive={isCurrentSection(item.routeId)} tooltipContent={item.title}>
            {#snippet child({ props })}
              <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
              <a href={item.url} {...props}>
                <item.icon />
                <Text style="md" class="ml-2">{item.title}</Text>
              </a>
            {/snippet}
          </Sidebar.MenuButton>
        </Sidebar.MenuItem>
      {/if}
    {/if}
  {/each}
</Sidebar.Group>
