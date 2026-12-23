<script lang="ts">
  import { m } from "#i18n/messages.js";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { calendarStore } from "#lib/stores/calendar.ts";
  import { channels as channelsStore } from "#lib/stores/channels.ts";
  import { type TCalendarItem } from "#lib/types/calendar.ts";
  import { toDisplayDateTime, utcToLocalWithoutDST } from "#lib/utils/datetime.ts";
  import { getCurrentTranslation } from "#lib/utils/localizations.ts";

  let {
    item,
  }: {
    item: TCalendarItem;
  } = $props();

  let channel = $derived(
    $channelsStore.channels.filter((x) => !x.archived).find((x) => x.id === item.channelId),
  );

  const setCalendarItem = () => {
    calendarStore.setCurSlot(item);
  };
</script>

<Button
  class="m-0 h-full w-full cursor-pointer justify-start rounded-none px-1 leading-none text-(--channel-color-contrast) hover:bg-transparent! hover:text-(--channel-color-contrast) focus:ring-1"
  variant="ghost"
  onclick={setCalendarItem}
>
  <span class="sr-only">
    {m["calendar.addAppointment.preview"]({
      time: toDisplayDateTime(utcToLocalWithoutDST(new Date(item.start)), {
        hour: "2-digit",
        minute: "2-digit",
      }),
      channel: channel ? getCurrentTranslation(channel.names) : m["unknown"](),
    })}
  </span>
</Button>
