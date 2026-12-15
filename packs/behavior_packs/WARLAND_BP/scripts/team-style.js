export const plainTeamName = (name) => name.replace(/§[0-9a-u]/gi, '');
export const teamNameKey = (name) => plainTeamName(name).toLowerCase();
export function validateTeamName(name) {
    if (!name || /[§&]/.test(name) || name.length > 20 || !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9_ -]{3,20}$/.test(plainTeamName(name)) || !/^\S+(?: \S+)*$/.test(plainTeamName(name)))
        throw Error('Usa 3–20 letras, números, espacios o guiones.');
    return name;
}
export function teamTag(team) { return `[${team.name}§r]§r`; }
const clean = (s) => s.replace(/§./gu, '').replace(/[\r\n\u0000-\u001f]/g, ' ');
export function formatTeamChat(team, playerName, message) {
    return `${team ? teamTag(team) + ' ' : ''}§f${clean(playerName)}§r: ${message.replace(/[\r\n\u0000-\u001f]/g, ' ')}§r`;
}
//# sourceMappingURL=team-style.js.map