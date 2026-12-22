export const plainTeamName = (name) => name.replace(/§[0-9a-u]/gi, '');
export const teamNameKey = (name) => plainTeamName(name).toLowerCase();
// Minecraft formatting is data, never part of a team's visible name or unique key.
export function validateTeamName(name) {
    if (typeof name !== 'string' || name.length>60 || /[^\S ]/u.test(name) ||
        /§(?![0-9a-f][^ §])/i.test(name))
        throw Error('Elige un color de la paleta y escribe un nombre válido.');
    const plain=name.replace(/§[0-9a-f]/gi,'');
    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9_ -]{3,20}$/.test(plain) || !/^\S+(?: \S+)*$/.test(plain))
        throw Error('Usa 3–20 letras, números, espacios o guiones.');
    return name;
}
export function teamColorRanges(name) {
    const text=plainTeamName(name);
    const ranges=[{label:'Todo',start:0,end:text.length}];
    if(text.includes(' '))for(const m of text.matchAll(/\S+/g))
        ranges.push({label:m[0].length<=12?m[0]:m[0].slice(0,10)+'…',start:m.index,end:m.index+m[0].length});
    for(let i=0;i<text.length;i++)if(text[i]!==' ')
        ranges.push({label:'Letra '+(i+1)+' · '+text[i],start:i,end:i+1,letter:true});
    return ranges;
}
export function paintTeamName(name, range, tone) {
    validateTeamName(name);
    if(!Number.isInteger(tone)||tone<0||tone>15)throw Error('Color inválido.');
    let code='',active='',pos=0,result='';
    for(let i=0;i<name.length;i++){
        if(name[i]==='§'){code=name[++i].toLowerCase();continue;}
        const next=pos>=range.start&&pos<range.end?tone.toString(16):code;
        if(name[i]!==' ' && next!==active){
            result+='§'+(next||'f');
            active=next;
        }
        result+=name[i];pos++;
    }
    return validateTeamName(result);
}
export function teamTag(team) { return `[${team.name}§r]§r`; }
const clean = (s) => s.replace(/§./gu, '').replace(/[\r\n\u0000-\u001f]/g, ' ');
export function formatTeamChat(team, playerName, message) {
    return `${team ? teamTag(team) + ' ' : ''}§f${clean(playerName)}§r: ${message.replace(/[\r\n\u0000-\u001f]/g, ' ')}§r`;
}
//# sourceMappingURL=team-style.js.map