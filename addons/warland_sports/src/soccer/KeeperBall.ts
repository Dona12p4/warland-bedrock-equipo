import type { ItemStack, Player, Vector3 } from "@minecraft/server";
import { sameRegisteredKeeperArea } from "./SoccerField.js";

const HELD_BY_KEEPER = "§8Balón retenido por el portero";
const DIMENSION = "§8Dimensión: ";
const ORIGIN = "§8Área: ";

export function markKeeperBall(item: ItemStack, player: Player): ItemStack {
  const { x, y, z } = player.location;
  item.setLore([HELD_BY_KEEPER, `${DIMENSION}${player.dimension.id}`, `${ORIGIN}${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`]);
  return item;
}

export function isKeeperBall(item: ItemStack): boolean {
  return item.getLore().includes(HELD_BY_KEEPER);
}

/** The retained ball can only be released in its original penalty area. */
export function keeperBallInOriginalArea(item: ItemStack, player: Player, position: Vector3 = player.location): boolean {
  if (!isKeeperBall(item)) return true;
  const lore = item.getLore();
  const dimension = lore.find(line => line.startsWith(DIMENSION));
  const originLine = lore.find(line => line.startsWith(ORIGIN));
  // Older marked items have no origin; the ordinary own-area check still applies.
  if (!dimension && !originLine) return true;
  if (!dimension || !originLine || dimension.slice(DIMENSION.length) !== player.dimension.id) return false;
  const parts = originLine.slice(ORIGIN.length).split(",").map(Number);
  if (parts.length !== 3 || parts.some(value => !Number.isFinite(value))) return false;
  const origin: Vector3 = { x: parts[0]! + 0.5, y: parts[1]!, z: parts[2]! + 0.5 };
  const same = sameRegisteredKeeperArea(player.dimension, origin, position);
  if (same !== null) return same;
  // A hand-built unregistered area has no field identity; bound the release
  // to the vicinity of the original save and still require marked area tiles.
  return Math.hypot(position.x - origin.x, position.z - origin.z) <= 18 && Math.abs(position.y - origin.y) <= 4;
}
