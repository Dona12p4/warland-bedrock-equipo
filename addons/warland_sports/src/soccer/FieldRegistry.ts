import type { Dimension, Vector3 } from "@minecraft/server";
import type { FieldIdentity } from "../core/FieldMatch.js";
import { sportsWorldState as scores } from "../bedrock/WorldStateAdapter.js";

const CENTER_MARKER = "warland:center_spot_block";
const GOAL_MARKER = "warland:goal_line_block";
const centers = new Map<string, Vector3[]>();

function centerProperty(dimension: Dimension): string {
  return `warland:soccer_centers_${dimension.id.replace(/[^a-z0-9_]/gi, "_")}`;
}

export function knownCenters(dimension: Dimension): Vector3[] {
  const key = dimension.id, cached = centers.get(key);
  if (cached) return cached;
  let spots: Vector3[] = [];
  try {
    const parsed: unknown = JSON.parse(scores.string(centerProperty(dimension), "[]"));
    if (Array.isArray(parsed)) spots = parsed.filter((p: unknown): p is Vector3 => {
      if (!p || typeof p !== "object") return false;
      const v = p as Partial<Vector3>;
      return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    });
  } catch { /* Invalid stored data is treated as no registered centers. */ }
  centers.set(key, spots);
  return spots;
}

/** Read-only snapshot; unloaded chunks cannot establish whether a center still exists. */
export function registeredSoccerFields(dimension: Dimension, position: Vector3): Array<{ center: Vector3; status: "available" | "missing" | "unknown"; distance: number }> {
  return knownCenters(dimension).map(center => {
    let status: "available" | "missing" | "unknown" = "unknown";
    try {
      const block = dimension.getBlock(center);
      if (block) status = block.typeId === CENTER_MARKER ? "available" : "missing";
    } catch { /* The chunk may be unloaded. */ }
    return { center: { ...center }, status, distance: Math.hypot(center.x + 0.5 - position.x, center.y + 1 - position.y, center.z + 0.5 - position.z) };
  }).sort((a, b) => a.distance - b.distance || a.center.x - b.center.x || a.center.y - b.center.y || a.center.z - b.center.z);
}

export function rememberCenter(dimension: Dimension, block: Vector3): void {
  const spots = knownCenters(dimension);
  if (!spots.some(p => p.x === block.x && p.y === block.y && p.z === block.z)) {
    spots.push({ x: block.x, y: block.y, z: block.z });
    scores.set(centerProperty(dimension), JSON.stringify(spots));
  }
}

/** Never select by proximity when multiple registered playing areas overlap. */
export function soccerFieldContext(dimension: Dimension, position: Vector3): { kind: "field"; field: FieldIdentity } | { kind: "none" | "ambiguous" | "unavailable" } {
  const candidates: FieldIdentity[] = [];
  for (const center of knownCenters(dimension)) {
    const dx = Math.abs(position.x - center.x - 0.5), dz = Math.abs(position.z - center.z - 0.5);
    if (dx > 33 || dz > 20 || position.y < center.y || position.y > center.y + 5) continue;
    const block = dimension.getBlock(center);
    if (!block) return { kind: "unavailable" };
    if (block.typeId !== CENTER_MARKER) return { kind: "unavailable" };
    const marker = dimension.getBlock({ x: center.x + 30, y: center.y, z: center.z });
    if (!marker) return { kind: "unavailable" };
    const length = marker.typeId === GOAL_MARKER ? 30 : 15, width = marker.typeId === GOAL_MARKER ? 18 : 9;
    if (dx <= length + 2 && dz <= width + 1) candidates.push({ dimension: dimension.id, x: center.x, y: center.y, z: center.z });
  }
  return candidates.length > 1 ? { kind: "ambiguous" } : candidates.length === 1 ? { kind: "field", field: candidates[0] } : { kind: "none" };
}

export function soccerFieldAvailability(dimension: Dimension, field: FieldIdentity): "available" | "missing" | "unknown" | "overlap" {
  try {
    if (dimension.id !== field.dimension || !knownCenters(dimension).some(c => c.x === field.x && c.y === field.y && c.z === field.z)) return "missing";
    const center = dimension.getBlock(field);
    if (!center) return "unknown";
    if (center.typeId !== CENTER_MARKER) return "missing";
    const marker = dimension.getBlock({ x: field.x + 30, y: field.y, z: field.z });
    if (!marker) return "unknown";
    const length = marker.typeId === GOAL_MARKER ? 30 : 15, width = marker.typeId === GOAL_MARKER ? 18 : 9;
    for (const other of knownCenters(dimension)) {
      if (other.x === field.x && other.y === field.y && other.z === field.z) continue;
      if (Math.abs(other.y - field.y) > 5 || Math.abs(other.x - field.x) > length + 32 || Math.abs(other.z - field.z) > width + 20) continue;
      const block = dimension.getBlock(other), otherMarker = dimension.getBlock({ x: other.x + 30, y: other.y, z: other.z });
      if (!block || !otherMarker) return "unknown";
      if (block.typeId !== CENTER_MARKER) continue;
      const otherLength = otherMarker.typeId === GOAL_MARKER ? 30 : 15, otherWidth = otherMarker.typeId === GOAL_MARKER ? 18 : 9;
      if (Math.abs(other.x - field.x) <= length + otherLength + 4 && Math.abs(other.z - field.z) <= width + otherWidth + 2) return "overlap";
    }
    return "available";
  } catch { return "unknown"; }
}

