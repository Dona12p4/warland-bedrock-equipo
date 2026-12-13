import type { Player, Vector3 } from "@minecraft/server";

const KEY = "warland:field_reference_v1";
export interface FieldReference { dimension: string; center: Vector3 }

function valid(value: unknown): value is FieldReference {
  if (!value || typeof value !== "object") return false;
  const ref = value as Partial<FieldReference>;
  return typeof ref.dimension === "string" && ref.dimension.length > 0 && ref.dimension.length <= 128 &&
    !!ref.center && [ref.center.x, ref.center.y, ref.center.z].every(Number.isSafeInteger);
}

/** A private navigation reference. It does not attach a player or a score to a match. */
export function fieldReference(player: Player): FieldReference | null {
  try {
    const value = player.getDynamicProperty(KEY);
    if (typeof value !== "string") return null;
    const parsed: unknown = JSON.parse(value);
    return valid(parsed) ? parsed : null;
  } catch { return null; }
}

export function saveFieldReference(player: Player, ref: FieldReference | null): boolean {
  if (ref && !valid(ref)) return false;
  try { player.setDynamicProperty(KEY, ref ? JSON.stringify(ref) : undefined); return true; }
  catch { return false; }
}

export function sameField(a: FieldReference | null, b: FieldReference): boolean {
  return !!a && a.dimension === b.dimension && a.center.x === b.center.x && a.center.y === b.center.y && a.center.z === b.center.z;
}

/** Cardinal directions use Minecraft coordinates: east +X, south +Z. */
export function fieldDirection(ref: FieldReference, dimension: string, position: Vector3): string {
  if (ref.dimension !== dimension) return `Está en otra dimensión: ${ref.dimension}.`;
  const dx = ref.center.x + 0.5 - position.x, dz = ref.center.z + 0.5 - position.z;
  const distance = Math.hypot(dx, dz);
  const altitude = Math.round(ref.center.y + 1 - position.y);
  if (distance < 2) return `Estás junto al centro.${Math.abs(altitude) >= 3 ? ` Diferencia de altura: ${altitude > 0 ? "+" : ""}${altitude} bloques.` : ""}`;
  const axes = [];
  if (Math.abs(dx) >= 1) axes.push(dx > 0 ? "este (+X)" : "oeste (-X)");
  if (Math.abs(dz) >= 1) axes.push(dz > 0 ? "sur (+Z)" : "norte (-Z)");
  return `${Math.round(distance)} bloques en horizontal hacia ${axes.join(" y ")}.${Math.abs(altitude) >= 3 ? ` Diferencia de altura: ${altitude > 0 ? "+" : ""}${altitude} bloques.` : ""}`;
}
