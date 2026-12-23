<script lang="ts">
  import { m } from "#i18n/messages.js";
  import type { SupportedLocale } from "#lib/const/locales.ts";
  import type { SelectTenant } from "#lib/server/db/central-schema.ts";
  import { type SelectAppointment } from "#lib/server/db/tenant-schema.ts";
  import { getChannelName, type SelectClient } from "#lib/server/email/email-service.ts";
  import type { ChannelWithRelations } from "#lib/server/services/channel-service.ts";
  import EmailButton from "./components/EmailButton.svelte";
  import EmailHeadline from "./components/EmailHeadline.svelte";
  import EmailLayout from "./components/EmailLayout.svelte";
  import EmailText from "./components/EmailText.svelte";
  import { renderAppointmentDate, renderAppointmentTime } from "./utils";

  let {
    locale,
    user,
    tenant,
    channel,
    appointment,
    address,
    cancelUrl,
  }: {
    locale: SupportedLocale;
    user: SelectClient & { name?: string };
    tenant: SelectTenant;
    channel: ChannelWithRelations | null;
    appointment: SelectAppointment & { agentName: string };
    address: {
      street: string;
      number: string;
      additionalAddressInfo?: string;
      zip: string;
      city: string;
    };
    cancelUrl: string;
  } = $props();
</script>

<EmailLayout {locale}>
  <EmailText variant="md">
    {m["emails.greeting"]({ name: user.name || user.email }, { locale })}
  </EmailText>
  <EmailText variant="md">
    {m["emails.appointmentReminder.introduction"]({ tenant: tenant.longName }, { locale })}
  </EmailText>
  <EmailHeadline>{getChannelName(channel, locale)}</EmailHeadline>
  <EmailText variant="md">
    {appointment.agentName}<br />
    {renderAppointmentDate(appointment.appointmentDate, locale, appointment.timezone)}<br />
    {renderAppointmentTime(appointment.appointmentDate, locale, appointment.timezone)}
  </EmailText>
  <EmailHeadline>{tenant.longName}</EmailHeadline>
  <EmailText variant="md">
    {address.street}
    {address.number}<br />
    {#if address.additionalAddressInfo}{address.additionalAddressInfo}<br />{/if}
    {address.zip}
    {address.city}
  </EmailText>
  <EmailButton href={cancelUrl}>
    {m["emails.appointmentReminder.action"]({}, { locale })}
  </EmailButton>
  <EmailText variant="md" color="text-light">
    {m["emails.appointmentReminder.reason"]({}, { locale })}
  </EmailText>
</EmailLayout>
