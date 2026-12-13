export type Team = "red" | "blue";
export interface TaggedPlayer { hasTag(tag: string): boolean }

/** Red has priority if a player has both legacy tags. */
export function teamOf(player: TaggedPlayer): Team | null {
  try {
    if (player.hasTag("warland_red")) return "red";
    if (player.hasTag("warland_blue")) return "blue";
  } catch { /* A disconnected player has no usable team. */ }
  return null;
}
