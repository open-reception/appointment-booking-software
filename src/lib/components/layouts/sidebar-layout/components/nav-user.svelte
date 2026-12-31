<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { LanguageSwitch } from "#lib/components/templates/language-switch/index.ts";
  import * as Avatar from "#lib/components/ui/avatar/index.ts";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.ts";
  import * as Sidebar from "#lib/components/ui/sidebar/index.ts";
  import { useSidebar } from "#lib/components/ui/sidebar/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { nameToAvatarFallback } from "#lib/utils/name.ts";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import ChevronsUpDownIcon from "@lucide/svelte/icons/chevrons-up-down";
  import LogOutIcon from "@lucide/svelte/icons/log-out";
  import AccountIcon from "@lucide/svelte/icons/shield-user";

  const sidebar = useSidebar();
</script>

<Sidebar.Menu>
  <Sidebar.MenuItem>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        {#snippet child({ props })}
          <Sidebar.MenuButton
            size="lg"
            class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            {...props}
          >
            <Avatar.Root class="size-8 rounded-lg">
              <Avatar.Fallback class="rounded-lg">
                {nameToAvatarFallback($auth.user?.name)}
              </Avatar.Fallback>
            </Avatar.Root>
            <div class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">{$auth.user?.name}</span>
              <span class="truncate text-xs">{$auth.user?.email}</span>
            </div>
            <ChevronsUpDownIcon class="ml-auto size-4" />
          </Sidebar.MenuButton>
        {/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        class="w-(--bits-dropdown-menu-anchor-width) min-w-56 rounded-lg"
        side={sidebar.isMobile ? "bottom" : "right"}
        align="end"
        sideOffset={4}
      >
        <DropdownMenu.Label class="p-0 font-normal">
          <div class="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
            <Avatar.Root class="size-8 rounded-lg">
              <Avatar.Fallback class="rounded-lg">
                {nameToAvatarFallback($auth.user?.name)}
              </Avatar.Fallback>
            </Avatar.Root>
            <div class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">{$auth.user?.name}</span>
              <span class="truncate text-xs">{$auth.user?.email}</span>
            </div>
          </div>
        </DropdownMenu.Label>
        <DropdownMenu.Separator />
        <DropdownMenu.Group>
          <LanguageSwitch class="w-full" triggerClass="w-[100%] [&>svg]:ml-auto" />
          <DropdownMenu.Item onclick={() => goto(resolve(ROUTES.DASHBOARD.ACCOUNT.MAIN))}>
            <AccountIcon />
            {m["nav.account"]()}
          </DropdownMenu.Item>
        </DropdownMenu.Group>
        <DropdownMenu.Separator />
        <DropdownMenu.Item onclick={() => goto(resolve(ROUTES.LOGOUT))}>
          <LogOutIcon />
          {m["nav.logout"]()}
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </Sidebar.MenuItem>
</Sidebar.Menu>
