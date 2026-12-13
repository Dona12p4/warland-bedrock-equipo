import * as bedrock from "@minecraft/server";
import type { BlockPermutation, Block, Dimension, Vector3 } from "@minecraft/server";

export const OLD_LOCKER_LABEL = "VESTIDOR\nCofre de Ender\nObjetos personales";
export const LOCKER_STORAGE_LABEL = "TAQUILLAS · ENDER\nToca puerta y cofre\nAlmacén personal";
export interface LockerStorageRecord { storage?: "pending" | "ender"; storageColumns?: number[] }
export type LockerPoint = (x: number, y: number, depth: number) => Vector3;
export const lockerInterior = "warland:locker_interior";
const panel = "warland:locker_panel";
const stateKey = "warland:door";
export const lockerColumn = (index: number) => ({ x: index < 6 ? -4 : 4, depth: index % 6 + 1 });
const facing = (x: number) => x < 0 ? "east" : "west";
const perm = (half: string, x: number) => bedrock.BlockPermutation.resolve(panel, { [stateKey]: half + "_" + facing(x) });
const interior = (x: number) => bedrock.BlockPermutation.resolve(lockerInterior, { [stateKey]: "open_" + facing(x) });
const chest = (x: number) => bedrock.BlockPermutation.resolve("minecraft:ender_chest", { "minecraft:cardinal_direction": facing(x) });
const matches = (b: Block, p: BlockPermutation) => b.permutation.matches(p.type.id, p.getAllStates());
function at(dim: Dimension, p: Vector3): Block {
  const b = dim.getBlock(p);
  if (!b) throw Error("Falta cargar la taquilla. Acércate y repite.");
  return b;
}
const legacy = (b: Block) => b.typeId === panel && [undefined, "legacy"].includes(b.permutation.getAllStates()[stateKey] as string | undefined);
function write(b: Block, p: BlockPermutation): void {
  if (matches(b, p)) return;
  b.setPermutation(p);
  if (!matches(b, p)) throw Error("No se pudo confirmar la taquilla; repite la acción.");
}

export function lockerPair(dim: Dimension, point: LockerPoint, index: number) {
  const { x, depth } = lockerColumn(index);
  const lower = at(dim, point(x, 2, depth)), upper = at(dim, point(x, 3, depth));
  const lo = matches(lower, perm("lower", x)), up = matches(upper, perm("upper", x));
  // Previously saved open doors used the closed panel identifier.
  const opened = matches(upper, interior(x)) || matches(upper, perm("open", x));
  const native = matches(lower, chest(x));
  return { x, depth, lower, upper, closed: lo && up, open: native && opened,
    partial: lo && opened, recognized: (lo || legacy(lower)) && (up || legacy(upper)) };
}

/** Deliberate, restartable conversion. Native Ender contents belong to players, not to this block. */
export function installLockerStorage<T extends LockerStorageRecord>(dim: Dimension, point: LockerPoint, record: T,
  save: (next: T) => void, side: "north" | "south"): { record: T; message: string } {
  const central = at(dim, point(0, 2, 6));
  const expectedCentral = bedrock.BlockPermutation.resolve("minecraft:ender_chest", { "minecraft:cardinal_direction": side === "north" ? "south" : "north" });
  if (!record.storage) {
    if (!matches(central, expectedCentral)) throw Error("El cofre central fue modificado o retirado; no se inicia la migración.");
    const columns: number[] = [];
    for (let i = 0; i < 12; i++) if (lockerPair(dim, point, i).recognized) columns.push(i);
    if (!columns.length) throw Error("No hay columnas antiguas reconocidas; se conserva el cofre central.");
    record = { ...record, storage: "pending", storageColumns: columns };
    save(record); // Confirm intent before the first change, including the central chest removal.
  }
  const columns = record.storageColumns!;
  // Read all enrolled pairs before touching any. Missing/foreign cells are never replaced.
  const pairs = columns.map(i => lockerPair(dim, point, i));
  let available = 0;
  for (const pair of pairs) {
    if (pair.recognized) {
      if (!pair.closed) {
        write(pair.lower, perm("lower", pair.x)); write(pair.upper, perm("upper", pair.x));
      }
      available++;
    } else if (pair.open || pair.partial) available++;
  }
  if (!available) throw Error("No hay taquillas utilizables; se conserva cualquier cofre central restante.");
  // Preserve custom signs and back text. Only replace the exact historical label.
  const sign = at(dim, point(0, 4, 6)).getComponent("minecraft:sign");
  let customSign = true;
  if (sign && !sign.getRawText() && sign.getText() === OLD_LOCKER_LABEL) {
    sign.setText(LOCKER_STORAGE_LABEL);
    if (sign.getText() !== LOCKER_STORAGE_LABEL) throw Error("No se pudo confirmar el rótulo; repite la actualización.");
    customSign = false;
  } else if (sign?.getText() === LOCKER_STORAGE_LABEL) customSign = false;
  if (record.storage === "pending") {
    if (!central.isAir && !matches(central, expectedCentral)) throw Error("Cambió el cofre central; se conserva y queda pendiente la migración.");
    if (!central.isAir) write(central, bedrock.BlockPermutation.resolve("minecraft:air"));
    record = { ...record, storage: "ender" };
    save(record);
  }
  // The permanent base only replaces the quartz supplied with an enrolled locker.
  // Rendering its sides inside the chest cell keeps native Ender interaction in that cell.
  let plinths = 0;
  for (const pair of pairs) {
    if (!pair.recognized && !pair.open && !pair.partial) continue;
    const base = at(dim, point(pair.x, 1, pair.depth));
    const target = bedrock.BlockPermutation.resolve("warland:locker_plinth", { "warland:facing": facing(pair.x) });
    if (base.typeId === "minecraft:smooth_quartz") write(base, target);
    if (matches(base, target)) plinths++;
  }
  // Once complete, do not erase a player construction in the former centre position.
  return { record, message: ` Taquillas personales: ${available}; columnas conservadas: ${12 - available}. Bases de taquilla: ${plinths}/${available}.` +
    " Toca la puerta y después el cofre inferior para acceder a tu Ender personal." +
    (customSign ? " Se conserva el rótulo personalizado." : "") };
}

/** Action chosen before scheduling: a duplicate open can never become an accidental close. */
export function operateLocker(dim: Dimension, point: LockerPoint, index: number, action: "open" | "close"): string {
  const pair = lockerPair(dim, point, index);
  if (action === "open") {
    if (pair.open) return "§bTaquilla abierta. Toca el cofre inferior.";
    if (!pair.closed && !pair.partial) throw Error("La taquilla tiene piezas modificadas; se conservan.");
    write(pair.upper, interior(pair.x));
    write(pair.lower, chest(pair.x));
    return "§bToca el cofre para abrir tu Ender. Toca la repisa para cerrar la taquilla.";
  }
  if (pair.closed) return "§bTaquilla cerrada.";
  if (!pair.open) throw Error("Repite la apertura de la taquilla para completar la transición pendiente.");
  write(pair.lower, perm("lower", pair.x));
  write(pair.upper, perm("upper", pair.x));
  return "§bTaquilla cerrada.";
}
