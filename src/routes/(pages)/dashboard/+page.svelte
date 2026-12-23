<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { m } from "#i18n/messages.js";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { InlineCode } from "#lib/components/ui/inline-code/index.ts";
  import { OnboardingGuide } from "#lib/components/ui/onboarding-guide/index.ts";
  import { Skeleton } from "#lib/components/ui/skeleton/index.ts";
  import TranslationWithComponent from "#lib/components/ui/translation-with-component/translation-with-component.svelte";
  import { Headline, Text } from "#lib/components/ui/typography/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { sidebar } from "#lib/stores/sidebar.ts";
  import { tenants } from "#lib/stores/tenants.ts";
  import { isSetupStateDone } from "#lib/utils/tenants.ts";
  import MenuPositionIcon from "@lucide/svelte/icons/corner-left-up";
  import CloseIcon from "@lucide/svelte/icons/x";
  import EmailReminder from "./(components)/EmailReminder.svelte";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { channels } from "#lib/stores/channels.ts";

  const tenant = $derived($tenants.currentTenant);
</script>

<svelte:head>
  <title>{m["dashboard.title"]()} - OpenReception</title>
</svelte:head>

<SidebarLayout
  breakcrumbs={[
    {
      label: m["nav.home"](),
      href: ROUTES.DASHBOARD.MAIN,
    },
  ]}
>
  {#if !$sidebar.isEducated}
    <div
      class="bg-muted -mt-4 mb-8 -ml-1 inline-flex w-auto items-center gap-3 self-start rounded-md p-2"
    >
      <MenuPositionIcon class="size-4" />
      <Text style="sm">
        {m["dashboard.sidebar.title"]()}<br />
        <span class="font-normal">
          <TranslationWithComponent
            translation={m["dashboard.sidebar.description"]({ name: "{name}" })}
            interpolations={[{ param: "{name}", value: m["nav.toggleSidebar"]() }]}
          />
        </span>
      </Text>
      <Button
        variant="ghost"
        size="xs"
        class="cursor-pointer px-0! pt-px"
        onclick={() => sidebar.setEducated(true, true)}
      >
        <CloseIcon />
        <span class="sr-only">{m.close()}</span>
      </Button>
    </div>
  {/if}
  <MaxPageWidth maxWidth="lg" class="flex flex-col gap-6">
    <Headline level="h1" style="h2">{m["dashboard.hello"]()} 👋</Headline>
    {#if $auth.user?.role === "GLOBAL_ADMIN"}
      {#if $tenants.isLoading}
        <Skeleton class="h-5 w-75 max-w-full" />
      {:else if $tenants.tenants.length === 0}
        <OnboardingGuide
          title={m["dashboard.tenants.setup.title"]()}
          steps={[
            {
              title: m["dashboard.tenants.setup.sections.tenants.title"](),
              description: m["dashboard.tenants.setup.sections.tenants.description"](),
              actions: [
                {
                  label: m["dashboard.tenants.setup.sections.tenants.action"](),
                  onClick: () => {
                    goto(resolve(ROUTES.DASHBOARD.TENANTS), { state: { action: "add" } });
                  },
                },
              ],
              isDone: false,
            },
          ]}
        />
      {:else if $tenants.currentTenant}
        <Text style="md">
          <TranslationWithComponent
            translation={m["dashboard.tenants.currentTenant"]({ name: "{name}" })}
            interpolations={[
              { param: "{name}", value: $tenants.currentTenant.shortName, snippet: inlineCode },
            ]}
          />
        </Text>
      {/if}
    {/if}
    {#if $auth.user && ["GLOBAL_ADMIN", "TENANT_ADMIN"].includes($auth.user?.role) && tenant && tenant.setupState !== "READY"}
      <OnboardingGuide
        title={m["dashboard.onboarding.title"]()}
        description={m["dashboard.onboarding.description"]()}
        steps={[
          {
            title: m["dashboard.onboarding.sections.settings.title"](),
            description: m["dashboard.onboarding.sections.settings.description"](),
            actions: [
              {
                label: m["dashboard.onboarding.sections.settings.action"](),
                onClick: () => {
                  goto(resolve(ROUTES.DASHBOARD.SETTINGS.MAIN));
                },
              },
            ],
            isDone: isSetupStateDone(tenant, "SETTINGS"),
          },
          {
            title: m["dashboard.onboarding.sections.agents.title"](),
            description: m["dashboard.onboarding.sections.agents.description"](),
            actions: [
              {
                label: m["dashboard.onboarding.sections.agents.action"](),
                onClick: () => {
                  goto(resolve(ROUTES.DASHBOARD.AGENTS), { state: { action: "add" } });
                },
              },
            ],
            isDone: isSetupStateDone(tenant, "AGENTS"),
            isLaterStep: !isSetupStateDone(tenant, "SETTINGS"),
          },
          {
            title: m["dashboard.onboarding.sections.channels.title"](),
            description: m["dashboard.onboarding.sections.channels.description"](),
            actions: [
              {
                label:
                  $channels.channels.length === 0
                    ? m["dashboard.onboarding.sections.channels.action"]()
                    : m["dashboard.onboarding.sections.channels.actionView"](),
                onClick: () => {
                  goto(resolve(ROUTES.DASHBOARD.CHANNELS), {
                    state: { action: $channels.channels.length === 0 ? "add" : undefined },
                  });
                },
              },
            ],
            isDone: isSetupStateDone(tenant, "CHANNELS"),
            isLaterStep: !isSetupStateDone(tenant, "AGENTS"),
          },
          {
            title: m["dashboard.onboarding.sections.staff.title"](),
            description: m["dashboard.onboarding.sections.staff.description"](),
            actions: [
              {
                label: m["dashboard.onboarding.sections.staff.action"](),
                onClick: () => {
                  goto(resolve(ROUTES.DASHBOARD.STAFF), { state: { action: "add" } });
                },
              },
            ],
            isDone: isSetupStateDone(tenant, "STAFF"),
            isLaterStep: !isSetupStateDone(tenant, "CHANNELS"),
          },
        ]}
      />
    {/if}
    {#if $auth.user && ["TENANT_ADMIN", "STAFF"].includes($auth.user?.role) && tenant && tenant.setupState === "READY"}
      <EmailReminder />
    {/if}
  </MaxPageWidth>
</SidebarLayout>

{#snippet inlineCode(value: string | number)}
  <InlineCode>{value}</InlineCode>
{/snippet}
