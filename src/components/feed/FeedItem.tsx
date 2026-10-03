import type { FeedEvent, Season } from "@/lib/game";

interface FeedItemProps {
  event: FeedEvent;
  season: Season;
  /** A tighter variant for the Home preview. */
  compact?: boolean;
}

/** One line of the feed: icon coin, the announcer's sentence, who it is about, when. */
export function FeedItem({ event, season, compact }: FeedItemProps) {
  void event;
  void season;
  void compact;
  return null;
}
