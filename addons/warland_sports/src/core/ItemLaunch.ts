import type { Container, Entity, ItemStack, Player } from "@minecraft/server";

/** Reserve one item and restore it if entity setup fails. */
export function launchReservedItem(
  player: Player, inventory: Container, slot: number, held: ItemStack,
  create: (remember: (entity: Entity) => void) => Entity,
  onRollback?: (entity: Entity) => void,
): Entity {
  const original = held.clone(), remaining = held.clone();
  if (remaining.amount > 1) { remaining.amount--; inventory.setItem(slot, remaining); }
  else inventory.setItem(slot);
  let spawned: Entity | undefined;
  try {
    return create(entity => { spawned = entity; });
  } catch (error) {
    if (spawned) {
      try { onRollback?.(spawned); } catch {}
      try { if (spawned.isValid()) spawned.remove(); } catch {}
    }
    try { inventory.setItem(slot, original); }
    catch { player.dimension.spawnItem(original, player.location); }
    throw error;
  }
}
