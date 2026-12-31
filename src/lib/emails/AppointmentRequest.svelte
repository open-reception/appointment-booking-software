<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { setLocale } from "#i18n/runtime.js";
  import type { SupportedLocale } from "#lib/const/locales.ts";
  import type { SelectTenant } from "#lib/server/db/central-schema.ts";
  import { type SelectAppointment } from "#lib/server/db/tenant-schema.ts";
  import { getChannelName, type SelectClient } from "#lib/server/email/email-service.ts";
  import type { ChannelWithRelations } from "#lib/server/services/channel-service.ts";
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
  }: {
    locale: SupportedLocale;
    user: SelectClient;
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
  } = $props();

  $effect(() => {
    setLocale(locale);
  });
</script>

<EmailLayout {locale}>
  <EmailText variant="md">{m["emails.greeting"]({ name: user.email }, { locale })}</EmailText>
  <EmailText variant="md">
    {m["emails.appointmentRequest.introduction"]({}, { locale })}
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
  <EmailText variant="md" color="text-light">
    {m["emails.appointmentRequest.reason"]({}, { locale })}
  </EmailText>
</EmailLayout>
