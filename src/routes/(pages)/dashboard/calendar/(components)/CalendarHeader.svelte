<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { getLocale } from "#i18n/runtime.js";
  import CalendarWeekWorkdays from "#lib/assets/custom-icons/calendar-week-workdays.svelte";
  import CalendarWeek from "#lib/assets/custom-icons/calendar-week.svelte";
  import { Button, buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as ButtonGroup from "#lib/components/ui/button-group/index.ts";
  import * as Popover from "#lib/components/ui/popover/index.js";
  import { auth } from "#lib/stores/auth.ts";
  import type { TAppointmentFilter, TCalendarMode } from "#lib/types/calendar.ts";
  import { cn } from "#lib/utils.ts";
  import {
    CalendarDate,
    getLocalTimeZone,
    isWeekend,
    today,
    type DateValue,
  } from "@internationalized/date";
  import { Calendar, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "@lucide/svelte";
  import type { CalendarView } from "../types";
  import CalendarMode from "./CalendarMode.svelte";
  import CalendarMonth from "./CalendarMonth.svelte";
  import { CALENDAR_ZOOM_STEPS, setViewCookie } from "./utils";

  let {
    selectedDate = $bindable(),
    scale = $bindable(),
    view = $bindable(),
    mode = $bindable(),
    shownAppointments = $bindable(),
    shownChannels = $bindable(),
    shownAgents = $bindable(),
  }: {
    selectedDate: CalendarDate;
    scale: number;
    view: CalendarView;
    mode: TCalendarMode;
    shownAppointments: TAppointmentFilter;
    shownChannels: string[];
    shownAgents: string[];
  } = $props();

  let open = $state(false);
  let isWeekView = $derived(view !== "day");

  const prev = () => {
    auth.refreshLastActive();
    const nextDate = new CalendarDate(
      selectedDate.year,
      selectedDate.month,
      selectedDate.day,
    ).subtract({
      days: isWeekView ? 7 : 1,
    });
    selectedDate = nextDate;
  };

  const next = () => {
    auth.refreshLastActive();
    const nextDate = new CalendarDate(selectedDate.year, selectedDate.month, selectedDate.day).add({
      days: isWeekView ? 7 : 1,
    });
    selectedDate = nextDate;
  };

  const setToToday = () => {
    auth.refreshLastActive();
    selectedDate = today(getLocalTimeZone());
  };

  const onSelectDay = (v: DateValue | undefined) => {
    auth.refreshLastActive();
    open = false;
    if (view === "week-workdays" && v && isWeekend(v, getLocale())) {
      view = "week";
    }
  };

  const getISOWeek = (date: CalendarDate): { week: number; year: number } => {
    // Convert to a Thursday of the same ISO week
    const dayOfWeek = date.toDate("UTC").getUTCDay() || 7; // Mon=1 ... Sun=7
    const thursday = date.add({ days: 4 - dayOfWeek });

    // The ISO year is the year of that Thursday
    const year = thursday.year;

    // Day of year for that Thursday
    const jan1 = new CalendarDate(year, 1, 1);
    const dayOfYear =
      (thursday.toDate("UTC").getTime() - jan1.toDate("UTC").getTime()) / 86_400_000 + 1;

    const week = Math.ceil(dayOfYear / 7);

    return { week, year };
  };

  const zoom = (direction: number) => {
    auth.refreshLastActive();
    const currentIndex = CALENDAR_ZOOM_STEPS.indexOf(scale);
    if (currentIndex === -1) return;
    const nextIndex = currentIndex + direction;
    scale = CALENDAR_ZOOM_STEPS[nextIndex];
    document.cookie = `calendarZoom=${CALENDAR_ZOOM_STEPS[nextIndex]}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Strict`;
  };

  const changeView = (newView: CalendarView) => {
    auth.refreshLastActive();
    view = newView;
    setViewCookie(newView);
  };
</script>

<div class="flex flex-col gap-4">
  <CalendarMode bind:mode bind:shownAppointments bind:shownAgents bind:shownChannels />
  <div
    class="flex flex-col items-start justify-between gap-2 min-[650px]:flex-row min-[650px]:items-center"
  >
    <div class={cn("-ml-1 flex items-center justify-between gap-5", isWeekView ? "w-60" : "w-75")}>
      <Button size="sm" variant="ghost" class="h-6 p-1!" onclick={prev}>
        <ChevronLeft />
      </Button>
      <Popover.Root bind:open>
        <Popover.Trigger
          class={cn(buttonVariants({ variant: "ghost" }), "h-auto py-1 leading-none font-normal")}
        >
          {#if isWeekView}
            {@const week = getISOWeek(selectedDate)}
            {m["calendar.calendarWeek"](week)}
          {:else}
            {Intl.DateTimeFormat(getLocale(), {
              year: "numeric",
              month: "long",
              day: "numeric",
              weekday: "short",
              timeZone: getLocalTimeZone().toString(),
            }).format(selectedDate.toDate(getLocalTimeZone()))}
          {/if}
        </Popover.Trigger>
        <Popover.Content class="w-64">
          <CalendarMonth
            bind:selectedDate
            {shownAppointments}
            {shownAgents}
            {shownChannels}
            {onSelectDay}
          />
        </Popover.Content>
      </Popover.Root>
      <Button size="sm" variant="ghost" class="h-6 p-1!" onclick={next}>
        <ChevronRight />
      </Button>
    </div>
    <div class="-order-1 ml-auto flex gap-3 min-[650px]:order-0">
      <ButtonGroup.Root aria-label={m["calendar.zoomOptions.title"]()}>
        <Button
          variant="outline"
          size="iconSm"
          disabled={CALENDAR_ZOOM_STEPS[0] === scale}
          onclick={() => zoom(-1)}
          title={m["calendar.zoomOptions.zoomOut"]()}
        >
          <ZoomOut />
          <span class="sr-only">{m["calendar.zoomOptions.zoomOut"]()}</span>
        </Button>
        <Button
          variant="outline"
          size="iconSm"
          disabled={CALENDAR_ZOOM_STEPS.slice(-1)[0] === scale}
          onclick={() => zoom(1)}
          title={m["calendar.zoomOptions.zoomIn"]()}
        >
          <ZoomIn />
          <span class="sr-only">{m["calendar.zoomOptions.zoomIn"]()}</span>
        </Button>
      </ButtonGroup.Root>
      <ButtonGroup.Root aria-label={m["calendar.viewOptions.title"]()}>
        <Button
          variant="outline"
          size="iconSm"
          onclick={() => changeView("day")}
          class={cn(view === "day" && "bg-muted dark:bg-accent")}
          title={m["calendar.viewOptions.day"]()}
        >
          <Calendar />
          <span class="sr-only">{m["calendar.viewOptions.day"]()}</span>
        </Button>
        <Button
          variant="outline"
          size="iconSm"
          onclick={() => changeView("week-workdays")}
          class={cn(view === "week-workdays" && "bg-muted dark:bg-accent")}
          title={m["calendar.viewOptions.week-workdays"]()}
        >
          <CalendarWeekWorkdays />
          <span class="sr-only">{m["calendar.viewOptions.week-workdays"]()}</span>
        </Button>
        <Button
          variant="outline"
          size="iconSm"
          onclick={() => changeView("week")}
          class={cn(view === "week" && "bg-muted dark:bg-accent")}
          title={m["calendar.viewOptions.week"]()}
        >
          <CalendarWeek />
          <span class="sr-only">{m["calendar.viewOptions.week"]()}</span>
        </Button>
      </ButtonGroup.Root>
      <Button
        size="sm"
        variant="outline"
        onclick={setToToday}
        disabled={selectedDate.toString() === today(getLocalTimeZone()).toString()}
      >
        {m["calendar.today"]()}
      </Button>
    </div>
  </div>
</div>
