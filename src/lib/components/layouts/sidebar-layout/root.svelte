<script lang="ts">
  import AppSidebar from "#lib/components/layouts/sidebar-layout/components/app-sidebar.svelte";
  import * as Breadcrumb from "#lib/components/ui/breadcrumb/index.ts";
  import { HorizontalPagePadding, PageWithClaim } from "#lib/components/ui/page/index.ts";
  import { Separator } from "#lib/components/ui/separator/index.ts";
  import * as Sidebar from "#lib/components/ui/sidebar/index.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import { sidebar } from "#lib/stores/sidebar.ts";
  import type { Snippet } from "svelte";
  import Notifications from "./components/notifications.svelte";

  let {
    children,
    sidebarRight,
    headerRight,
    breakcrumbs,
  }: HTMLAttributes<HTMLDivElement> & {
    breakcrumbs?: Array<{ label: string; href: string }>;
    headerRight?: Snippet;
    sidebarRight?: Snippet;
  } = $props();
</script>

<Sidebar.Provider bind:open={$sidebar.isOpen} onOpenChange={(open) => sidebar.setOpen(open)}>
  <AppSidebar />
  <Sidebar.Inset>
    <PageWithClaim>
      <HorizontalPagePadding class="pb-5">
        <header
          class="mb-3 flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12"
        >
          <div class="flex w-full items-center gap-2">
            <Sidebar.Trigger
              class="-ml-1"
              onclick={() => {
                sidebar.setEducated(true, true);
              }}
            />
            <Notifications />
            {#if breakcrumbs && breakcrumbs.length > 0}
              <Separator orientation="vertical" class="mr-2 data-[orientation=vertical]:h-4" />
              <Breadcrumb.Root>
                <Breadcrumb.List>
                  {#each breakcrumbs as crumb, index (`${crumb.href}-${index}`)}
                    {#if index === breakcrumbs.length - 1}
                      <Breadcrumb.Item>
                        <Breadcrumb.Page>
                          {crumb.label}
                        </Breadcrumb.Page>
                      </Breadcrumb.Item>
                    {:else}
                      <Breadcrumb.Item class="hidden md:block">
                        <Breadcrumb.Link href={crumb.href}>
                          {crumb.label}
                        </Breadcrumb.Link>
                      </Breadcrumb.Item>
                      <Breadcrumb.Separator class="hidden md:block" />
                    {/if}
                  {/each}
                </Breadcrumb.List>
              </Breadcrumb.Root>
            {/if}
            {#if headerRight}
              <div class="ml-auto">
                {@render headerRight?.()}
              </div>
            {/if}
          </div>
        </header>
        {@render children?.()}
      </HorizontalPagePadding>
    </PageWithClaim>
  </Sidebar.Inset>
  {#if sidebarRight}
    {@render sidebarRight?.()}
  {/if}
</Sidebar.Provider>
