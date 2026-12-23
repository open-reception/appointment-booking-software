<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { MaxPageWidth } from "#lib/components/layouts/max-page-width/index.ts";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import { PageHeadline } from "#lib/components/templates/page-headline/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { resolve } from "$app/paths";
  import { ChangePassphraseForm } from "./(components)/change-passphrase-form";
</script>

<SidebarLayout
  breakcrumbs={[
    {
      label: m["nav.account"](),
      href: ROUTES.DASHBOARD.ACCOUNT.MAIN,
    },
    {
      label: m["account.change-passphrase.navItem"](),
      href: ROUTES.DASHBOARD.ACCOUNT.CHANGE_PASSPHRASE,
    },
  ]}
>
  <MaxPageWidth maxWidth="md" class="flex flex-col gap-6">
    <PageHeadline
      title={m["account.change-passphrase.title"]()}
      backHref={resolve(ROUTES.DASHBOARD.ACCOUNT.MAIN)}
    />
    <ChangePassphraseForm />
  </MaxPageWidth>
</SidebarLayout>
