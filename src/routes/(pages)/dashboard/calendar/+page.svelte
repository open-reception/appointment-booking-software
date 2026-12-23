<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { m } from "#i18n/messages.js";
  import { SidebarLayout } from "#lib/components/layouts/sidebar-layout/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { closeDialog, ResponsiveDialog } from "#lib/components/ui/responsive-dialog/index.ts";
  import { ROUTES } from "#lib/const/routes.ts";
  import { auth } from "#lib/stores/auth.ts";
  import { calendarStore } from "#lib/stores/calendar.ts";
  import { channels as channelsStore } from "#lib/stores/channels.ts";
  import { sidebar } from "#lib/stores/sidebar.ts";
  import type { TAppointmentFilter, TCalendarMode } from "#lib/types/calendar.ts";
  import { getCurrentTranslation } from "#lib/utils/localizations.ts";
  import { getLocalTimeZone, today, type CalendarDate } from "@internationalized/date";
  import { SlidersHorizontal } from "@lucide/svelte";
  import { createQuery, useQueryClient } from "@tanstack/svelte-query";
  import { onMount } from "svelte";
  import AddAppointment from "./(components)/add-appointment/AddAppointment.svelte";
  import Appointment from "./(components)/Appointment.svelte";
  import CalendarDay from "./(components)/CalendarDay.svelte";
  import CalendarFilters from "./(components)/CalendarFilters.svelte";
  import CalendarHeader from "./(components)/CalendarHeader.svelte";
  import CalendarLegend from "./(components)/CalendarLegend.svelte";
  import CalendarLines from "./(components)/CalendarLines.svelte";
  import CalendarWeek from "./(components)/CalendarWeek.svelte";
  import MoveAppointment from "./(components)/MoveAppointment.svelte";
  import { calendarMonthQuery } from "./(components)/queries";
  import { convertDate, getOperatingHours, openAppointmentById } from "./(components)/utils";
  import type { CalendarView } from "./types";
  import CalendarScrollArea from "./(components)/CalendarScrollArea.svelte";

  const queryClient = useQueryClient();
  const tenantId = $derived($auth.user?.tenantId);
  const curEmptySlot = $derived($calendarStore.curEmptySlot);
  const curItem = $derived($calendarStore.curItem);
  const channels = $derived($channelsStore.channels);
  let selectedDate: CalendarDate = $state(
    "date" in page.state
      ? convertDate(history?.state["sveltekit:states"].date)
      : today(getLocalTimeZone()),
  );
  const query = createQuery(() => calendarMonthQuery(tenantId as string, selectedDate));
  const calendar = $derived(query.data);
  let shownAppointments: TAppointmentFilter = $state("all");
  let shownChannels: string[] = $state([]);
  let shownAgents: string[] = $state([]);
  let mode: TCalendarMode = $state({
    mode: "VIEW",
  });
  let view: CalendarView = $state(page.data.calendarView);
  let hours = $derived.by(() => getOperatingHours(channels, calendar));
  let scale = $state(page.data.calendarZoom);
  let isCalendarScrollableRight = $state(false);

  $effect(() => {
    if (calendar && history.state["sveltekit:states"]?.appointmentId) {
      // Wait 100ms to ensure that the calendar items are rendered
      setTimeout(() => {
        openAppointmentById(
          calendar,
          channels,
          history.state["sveltekit:states"].appointmentId,
          () => {
            goto(resolve(ROUTES.DASHBOARD.CALENDAR), { shallow: true, replace: true });
          },
        );
      }, 100);
    }
  });

  // Navigating to appointment, if calendar is already mounted
  $effect(() => {
    if (
      "isNavigatingOnCalendarPage" in page.state &&
      "date" in page.state &&
      "appointmentId" in page.state
    ) {
      shownAppointments = "all";

      // navigate to date
      const date = convertDate(page.state.date as string);
      if (date.toString() !== selectedDate.toString()) {
        selectedDate = date;
      }

      // open appointment
      if (calendar) {
        openAppointmentById(
          calendar,
          channels,
          history.state["sveltekit:states"].appointmentId,
          () => {
            goto(resolve(ROUTES.DASHBOARD.CALENDAR), { shallow: true, replace: true });
          },
        );
      }
    }
  });

  onMount(() => {
    if (history.state["sveltekit:states"]?.date) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { date, ...rest } = history.state["sveltekit:states"];
      goto(resolve(ROUTES.DASHBOARD.CALENDAR), { shallow: true, replace: true, state: rest });
    }
  });

  const updateCalendar = async () => {
    if (tenantId) {
      queryClient.invalidateQueries({
        queryKey: ["calendar"],
      });
    }
  };

  const closeAppointmentDetail = () => {
    $calendarStore.curItem = null;
  };
</script>

<svelte:head>
  <title>{m["calendar.title"]()} - OpenReception</title>
</svelte:head>

<SidebarLayout breakcrumbs={[{ label: m["nav.calendar"](), href: ROUTES.DASHBOARD.CALENDAR }]}>
  <div class="flex flex-col gap-10 contain-inline-size">
    <CalendarHeader
      bind:selectedDate
      bind:scale
      bind:view
      bind:mode
      bind:shownAppointments
      bind:shownAgents
      bind:shownChannels
    />

    <CalendarScrollArea {hours} {scale} {shownAgents} bind:isCalendarScrollableRight>
      {#if view === "day"}
        <CalendarLegend day={selectedDate} isLoading={calendar === undefined} bind:scale />
        <CalendarDay
          day={selectedDate}
          {selectedDate}
          {calendar}
          {shownAppointments}
          {shownAgents}
          {shownChannels}
          earliestStartHour={hours.from}
          latestEndHour={hours.to}
          bind:scale
        />
        <CalendarLines
          day={selectedDate}
          earliestStartHour={hours.from}
          latestEndHour={hours.to}
          isLoading={calendar === undefined}
          {isCalendarScrollableRight}
          bind:scale
        />
      {:else}
        <CalendarWeek
          day={selectedDate}
          {selectedDate}
          {calendar}
          {shownAppointments}
          {shownAgents}
          {shownChannels}
          {view}
          earliestStartHour={hours.from}
          latestEndHour={hours.to}
          {isCalendarScrollableRight}
          bind:scale
        />
      {/if}
    </CalendarScrollArea>
  </div>
  {#snippet headerRight()}
    <Button
      size="sm"
      variant="ghost"
      onclick={() => sidebar.setCalendarExpanded(!$sidebar.isCalendarExpanded)}
      class="lg:hidden"
    >
      <SlidersHorizontal />
    </Button>
  {/snippet}
  {#snippet sidebarRight()}
    <CalendarFilters
      bind:shownAppointments
      bind:shownChannels
      bind:shownAgents
      bind:scale
      bind:view
      bind:selectedDate
    />
  {/snippet}
</SidebarLayout>

{#if curItem && tenantId}
  <Appointment
    {tenantId}
    bind:mode
    bind:shownAppointments
    bind:shownChannels
    item={curItem}
    {updateCalendar}
    close={closeAppointmentDetail}
  />
{/if}

{#if curEmptySlot && tenantId}
  {@const channel = channels.find((c) => c.id === curEmptySlot.channelId)}
  {#if ["VIEW", "ADD_FOLLOW_UP", "ADD_AFTER_FAIL"].includes(mode.mode)}
    <ResponsiveDialog
      id="current-calendar-slot"
      title={m["calendar.addAppointment.title"]()}
      description={channel ? getCurrentTranslation(channel.names) : undefined}
      triggerHidden={true}
    >
      <AddAppointment
        {tenantId}
        item={curEmptySlot}
        bind:mode
        bind:shownAppointments
        bind:shownChannels
        bind:shownAgents
        {updateCalendar}
      />
    </ResponsiveDialog>
  {:else if mode.mode === "MOVE"}
    <MoveAppointment
      bind:mode
      {tenantId}
      item={curEmptySlot}
      updateCalendar={() => {
        closeDialog("current-calendar-slot");
        shownAppointments = "all";
        shownChannels = [];
        mode = { mode: "VIEW" };
        updateCalendar();
      }}
    />
  {/if}
{/if}
