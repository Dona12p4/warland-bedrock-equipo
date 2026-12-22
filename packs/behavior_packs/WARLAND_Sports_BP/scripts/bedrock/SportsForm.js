import { ActionFormData, FormCancelationReason } from "@minecraft/server-ui";
export const back = ["back", "Volver", "back"];
export const cancel = ["back", "Cancelar", "cancel"];
export async function choose(player, title, body, actions) {
    const form = new ActionFormData().title('WL / '+title).body(body);
    for (const [, label, icon] of actions)
        form.button(label, `textures/warland/sports/ui/${icon}`);
    const result = await form.show(player);
    if (!player.isValid)
        return "close";
    if (result.canceled)
        return result.cancelationReason === FormCancelationReason.UserClosed ? "back" : "close";
    return result.selection === undefined ? "close" : actions[result.selection]?.[0] ?? "close";
}
export function confirm(player, title, body, label) {
    return choose(player, title, body, [["confirm", label, "confirm"], cancel]);
}
export const coordinates = (field) => `X ${field.x}, Y ${field.y}, Z ${field.z}`;
export const teamLabel = (team) => team === "red" ? "Rojo" : team === "blue" ? "Azul" : "Sin equipo";
