import { VideoChannelRows as InteractiveRows } from "./VideoModal";
import { formatRelativeTime } from "@/lib/format";
import type { VideoChannelRow } from "@/lib/youtube";

// Serialize the display labels once: browser clocks and timezones cannot change hydration.
export function VideoChannelRows({ rows }: { rows: VideoChannelRow[] }) {
  const timeLabels = Object.fromEntries(rows.flatMap(row => row.videos.map(video =>
    [video.id, formatRelativeTime(video.publishedAt)])));
  return <InteractiveRows rows={rows} timeLabels={timeLabels} />;
}
