import type { Player } from "@minecraft/server";
import { ActionFormData, FormCancelationReason } from "@minecraft/server-ui";

export type MenuAction<T extends string> = readonly [action: T, label: string, icon: string];
export type MenuResult<T extends string> = T | "back" | "close";

export const back = ["back", "Volver", "back"] as const;
export const cancel = ["back", "Cancelar", "cancel"] as const;

export async function choose<T extends string>(
  player: Player, title: string, body: string, actions: readonly MenuAction<T>[]
): Promise<MenuResult<T>> {
  const form = new ActionFormData().title(title).body(body);
  for (const [, label, icon] of actions) form.button(label, `textures/warland/sports/ui/${icon}`);
  const result = await form.show(player);
  if (!player.isValid()) return "close";
  if (result.canceled) return result.cancelationReason === FormCancelationReason.UserClosed ? "back" : "close";
  return result.selection === undefined ? "close" : actions[result.selection]?.[0] ?? "close";
}

export function confirm(player: Player, title: string, body: string, label: string): Promise<MenuResult<"confirm">> {
  return choose(player, title, body, [["confirm", label, "confirm"], cancel]);
}

export const coordinates = (field: { x: number; y: number; z: number }) => `X ${field.x}, Y ${field.y}, Z ${field.z}`;
export const teamLabel = (team: "red" | "blue" | null) => team === "red" ? "Rojo" : team === "blue" ? "Azul" : "Sin equipo";
