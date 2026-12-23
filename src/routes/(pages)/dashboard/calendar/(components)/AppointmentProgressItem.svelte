<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { type SelectAppointmentProgress } from "#lib/server/db/tenant-schema.ts";
  import { getCurrentTranslation } from "#lib/utils/localizations.ts";
  import AppointmentProgressIcon from "./AppointmentProgressIcon.svelte";

  let {
    state,
  }: {
    state: SelectAppointmentProgress;
  } = $props();
</script>

<AppointmentProgressIcon icon={state.icon} />
{getCurrentTranslation(state.names) || m["unknown"]()}
