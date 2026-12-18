<script lang="ts">
  import { m } from "$i18n/messages";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import { PageHeadline } from "#lib/components/templates/page-headline/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
</script>

<SidebarLayout
  breakcrumbs={[
    {
      label: m["nav.account"](),
      href: ROUTES.DASHBOARD.ACCOUNT.MAIN,
    },
    {
      label: m["account.change-email.navItem"](),
      href: ROUTES.DASHBOARD.ACCOUNT.CHANGE_EMAIL,
    },
  ]}
>
  <MaxPageWidth maxWidth="md" class="flex flex-col gap-6">
    <PageHeadline
      title={m["account.change-email.title"]()}
      backHref={ROUTES.DASHBOARD.ACCOUNT.MAIN}
    />
  </MaxPageWidth>
</SidebarLayout>
