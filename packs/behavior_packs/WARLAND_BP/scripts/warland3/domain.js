// Reglas de WARLAND 3. No importan APIs del juego ni activan la temporada por sí solas.
export const W3 = {
    durationDays: 30, timeRewardMs: 30 * 60 * 1000,
    missionRewards: { easy: 1, medium: 2, hard: 3 },
    minimumHealth: 1, maximumHealth: 20, deathLoss: 2, heartRecovery: 2,
    insurancePrice: 40, heartPrice: 100, maxInsurance: 1,
};
const integer = (n, label, minimum = 0) => {
    if (!Number.isSafeInteger(n) || n < minimum)
        throw new Error(`${label}: valor inválido.`);
};
export function localDay(at) {
    if (!Number.isFinite(at))
        throw new Error("Fecha inválida.");
    return new Date(at - 5 * 3600000).toISOString().slice(0, 10);
}
export const newSeason = () => ({ schema: 1, startedAt: null, firstMandateAt: null });
export function seasonDay(season, at) {
    if (season.startedAt === null || at < season.startedAt)
        return 0;
    return Math.floor((Date.parse(localDay(at)) - Date.parse(localDay(season.startedAt))) / 86400000) + 1;
}
export function phaseAt(season, at) {
    const day = seasonDay(season, at);
    return day === 0 ? "preparation" : day > 30 ? "finished" : day <= 7 ? "fall" : day <= 14 ? "difficulty" : day <= 21 ? "invasion" : "counterattack";
}
export function startSeason(season, at) {
    if (season.startedAt !== null)
        throw new Error("La temporada ya tiene fecha de inicio.");
    localDay(at);
    season.startedAt = at;
}
export function activateFirstMandate(season, at) {
    const day = seasonDay(season, at);
    if (day < 7 || day > 30)
        throw new Error("El Primer Mandato se activa desde el final de la primera semana durante la temporada.");
    if (season.firstMandateAt === null)
        season.firstMandateAt = at;
}
export const firstMandateApplies = (season, at) => season.firstMandateAt !== null && at >= season.firstMandateAt;
export function createAccount(id, name, admin, balance = 0, teamId = null) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id))
        throw new Error("Identidad inválida.");
    integer(balance, "Saldo");
    return { schema: 1, id, name, admin, teamId, balance, openingBalance: balance, generatedTime: 0, generatedMissions: 0, spentShop: 0,
        playMs: 0, maximumHealth: 20, insurance: false, sequence: 0, days: {}, recentOperations: [], pending: [] };
}
function post(a, kind, delta, at, operation, extra = {}) {
    if (!Number.isSafeInteger(delta))
        throw new Error("Importe inválido.");
    integer(a.balance + delta, "Saldo resultante");
    if (!operation || operation.length > 160)
        throw new Error("Operación inválida.");
    if (a.recentOperations.includes(operation))
        throw new Error("Operación ya procesada.");
    localDay(at);
    a.balance += delta;
    const tx = { ...extra, schema: 1, id: `${a.id}_${++a.sequence}`, operation, at, accountId: a.id, player: a.name, admin: a.admin, teamId: a.teamId,
        kind, delta, balanceAfter: a.balance };
    a.pending.push(tx);
    a.recentOperations.push(operation);
    if (a.recentOperations.length > 128)
        a.recentOperations.shift();
    return tx;
}
// Cost per lot, then units delivered. The counter and ledger must share this table.
export const marketLots=Object.freeze({
    bread:Object.freeze([4,8]), torch:Object.freeze([3,16]),
    totem_of_undying:Object.freeze([60,1]), golden_apple:Object.freeze([8,1]),
    trail:Object.freeze([24,1]), badge:Object.freeze([16,1])
});
export function marketPurchase(a, product, amount, at, operation, free) {
    const row = marketLots[product];
    if (!Array.isArray(row) || amount !== (free ? 0 : row[0])) throw Error('La oferta cambió. Abre el puesto de nuevo.');
    if (a.balance < amount) throw Error('Warcoins insuficientes.');
    const unique = product==='trail'||product==='badge';
    if (unique && a.market?.[product]) throw Error('Ya tienes este cosmético.');
    const tx = post(a, 'market_purchase', -amount, at, operation, {product, quantity:row[1], lotPrice:amount});
    a.spentShop += amount;
    if (unique) a.market={...a.market,[product]:true};
    return tx;
}
export function recordOpening(a, at) {
    if (a.sequence !== 0)
        throw new Error("La cuenta ya está inicializada.");
    return post(a, "opening", 0, at, "opening", { reference: `Saldo previo: ${a.openingBalance}. No es emisión nueva.` });
}
export function adjustBetaBalance(a, delta, at) {
    if (!Number.isSafeInteger(delta) || a.balance + delta < 0 || a.balance + delta > 2147483647)
        throw Error('Saldo de prueba fuera de rango.');
    return post(a, 'beta_adjustment', delta, at, 'scoreboard:' + String(a.sequence + 1), { reference: 'Ajuste de scoreboard en beta; no representa tiempo ni misiones.' });
}
export function creditBeta(a, amount, at) {
    integer(amount, 'Crédito de beta', 1);
    return post(a, 'beta_credit', amount, at, 'beta:' + String(a.sequence + 1), { reference: 'Monedas ficticias del mundo beta; no representan tiempo jugado.' });
}
// El adaptador entrega tiempo conectado real; un reloj detenido o una sesión cerrada no lo incrementa.
export function creditConnectedTime(a, cumulativeMs, at) {
    integer(cumulativeMs, "Tiempo acumulado");
    if (cumulativeMs <= a.playMs)
        return;
    const amount = Math.floor(cumulativeMs / W3.timeRewardMs) - Math.floor(a.playMs / W3.timeRewardMs);
    const tx = amount ? post(a, "time", amount, at, `time:${Math.floor(cumulativeMs / W3.timeRewardMs)}`, { reference: `${cumulativeMs} ms conectados acumulados` }) : undefined;
    a.playMs = cumulativeMs;
    a.generatedTime += amount;
    return tx;
}
export function assignDailyMissions(a, at, definitions) {
    const day = localDay(at);
    if (a.days[day])
        return;
    for (const tier of ["easy", "medium", "hard"]) {
        if (!definitions[tier]?.id)
            throw new Error("Falta una misión diaria.");
        integer(definitions[tier].target, "Objetivo", 1);
    }
    a.days[day] = Object.fromEntries(Object.entries(definitions).map(([tier, definition]) => [tier, { ...definition, progress: 0, paid: false }]));
    // Mantener acotado el registro activo. El diario de transacciones conserva los pagos.
    for (const old of Object.keys(a.days).sort().slice(0, -35)) {
        delete a.days[old];
        if (a.explored)
            delete a.explored[old];
    }
}
export function activeMission(day) {
    return ['easy', 'medium', 'hard'].find(t => day?.[t] && !day[t].paid);
}
export function advanceMission(a, at, tier, missionId, amount) {
    integer(amount, "Progreso");
    const mission = a.days[localDay(at)]?.[tier];
    if (!mission || mission.id !== missionId || activeMission(a.days[localDay(at)]) !== tier)
        return;
    mission.progress = Math.min(mission.target, mission.progress + amount);
}
export function claimMission(a, at, tier) {
    const day = localDay(at), mission = a.days[day]?.[tier];
    if (!mission || mission.progress < mission.target || (!mission.paid && activeMission(a.days[day]) !== tier))
        throw new Error("Misión incompleta.");
    if (mission.paid)
        throw new Error("La misión de hoy ya fue cobrada.");
    const tx = post(a, "mission", W3.missionRewards[tier], at, `mission:${day}:${tier}`, { reference: mission.id });
    mission.paid = true;
    a.generatedMissions += tx.delta;
    return tx;
}
// Se ejecuta dentro de la misma escritura que el progreso: recompensa y marca pagada juntas.
export function rewardCompletedMissions(a, at) {
    const rewards = [];
    for (const tier of ['easy', 'medium', 'hard']) {
        const mission = a.days[localDay(at)]?.[tier];
        if (mission && !mission.paid && mission.progress < mission.target) break;
        if (mission && !mission.paid && mission.progress >= mission.target)
            rewards.push({ tier, transaction: claimMission(a, at, tier) });
    }
    return rewards;
}
// Health is stored in half-hearts. A player who once reached the minimum
// can reach 19 points. Quote the actual recovery, never the unused half.
export function shopPrices() {
    return { insurance: W3.insurancePrice, heart: W3.heartPrice, halfHeart: W3.heartPrice / W3.heartRecovery };
}
export function heartCount(hp, compact = false) {
    const value = String(hp / 2).replace('.', ',');
    if (compact) return value;
    return hp === 1 ? 'medio corazón' : hp === 2 ? 'un corazón' : value + ' corazones';
}
export function heartQuote(a, free = false) {
    const hp = a.maximumHealth;
    integer(hp, 'Vida máxima', W3.minimumHealth);
    const points = Math.max(0, Math.min(W3.heartRecovery, W3.maximumHealth - hp));
    const regular = points * W3.heartPrice / W3.heartRecovery;
    return { hp, points, regular, cost: free ? 0 : regular, amount: points === 1 ? 'medio corazón' : 'un corazón' };
}
export function purchase(a, product, at, operation, price) {
    if (product !== "insurance" && product !== "heart")
        throw new Error("Producto inválido.");
    const quote = product === "heart" ? heartQuote(a, price === 0) : undefined;
    const amount = price ?? (quote?.cost ?? W3.insurancePrice);
    integer(amount, "Precio", 0);
    if (product === "insurance" && a.insurance)
        throw new Error("Ya tienes un seguro. Debes consumirlo antes de comprar otro.");
    if (product === "heart" && a.maximumHealth >= W3.maximumHealth)
        throw new Error("Ya tienes los diez corazones máximos.");
    if (quote && amount !== quote.cost)
        throw new Error("La cantidad de vida cambió. Revisa el precio.");
    if (a.balance < amount)
        throw new Error("Warcoins insuficientes.");
    const tx = post(a, product === "insurance" ? "insurance_purchase" : "heart_purchase", -amount, at, operation, { product, quantity: 1, unitPrice: amount, ...(quote ? { healthPoints: quote.points } : {}) });
    a.spentShop += amount;
    if (product === "insurance")
        a.insurance = true;
    else
        a.maximumHealth += quote.points;
    return tx;
}
export function death(a, season, at) {
    const insured = a.insurance, before = a.maximumHealth;
    a.insurance = false;
    const globalEffect = firstMandateApplies(season, at);
    if (globalEffect)
        a.maximumHealth = Math.max(W3.minimumHealth, a.maximumHealth - W3.deathLoss);
    return { insured, lostHealth: before - a.maximumHealth, globalEffect };
}
export function reflectedHealth(current, actualDamage) {
    if (!Number.isFinite(current) || !Number.isFinite(actualDamage) || actualDamage < 0)
        throw new Error("Daño inválido.");
    if (current <= 1)
        return current; // No reanima ni cura a alguien ya muerto.
    return Math.max(1, current - actualDamage);
}
export function economyIndicators(accounts) {
    const players = accounts.filter(a => !a.admin);
    const teams = {};
    for (const a of players)
        teams[a.teamId ?? "unassigned"] = (teams[a.teamId ?? "unassigned"] ?? 0) + a.balance;
    return { playerCount: players.length, circulating: players.reduce((n, a) => n + a.balance, 0), opening: players.reduce((n, a) => n + a.openingBalance, 0),
        generatedTime: players.reduce((n, a) => n + a.generatedTime, 0), generatedMissions: players.reduce((n, a) => n + a.generatedMissions, 0), spentShop: players.reduce((n, a) => n + a.spentShop, 0), teams };
}

// Paid rounds and lifetime goals share the same journal as shop and daily rewards.
// A pending item belongs to this account until inventory delivery succeeds.
export const FEE=2;
export function roundQuote(kind,score,diamond,bonus=true){
 if(kind==='rodillos')return {wc:score===12?10:score===3?3:0,item:score===12&&diamond?'totem_of_undying':null};
 if(kind==='ruleta')return {wc:score===12?16:score===2?4:0};
 if(kind==='memoria')return {wc:score===8?6:0};
 if(kind!=='reflejos')throw Error('Máquina no disponible.');
 const perfect=score===6;
 return {wc:perfect?(bonus?4:2):0,item:perfect&&bonus?'golden_apple':null};
}
function storeGift(a,item,op){
 if(!a.eclipseItem)a.eclipseItem={item,op};
 else (a.eclipseQueue??=[]).push({item,op});
}
export function buyRound(a,kind,at,op,roll,parallel=false){
 if(a.eclipseItem&&(!parallel||(a.eclipseQueue?.length??0)>=12))throw Error('Recoge tu premio antes de jugar.');
 if(a.balance<FEE)throw Error('Necesitas 2 WC.');
 const instant=kind==='rodillos'||kind==='ruleta'||kind==='memoria';
 const win=roundQuote(kind,instant?roll.score:0,roll?.diamond);
 if(a.balance-FEE+win.wc>2147483647)throw Error('Saldo fuera de rango.');
 const tx=post(a,'arcade_round',win.wc-FEE,at,op,{product:kind,fee:FEE,reward:win.wc,prize:win.item});
 if(win.item)storeGift(a,win.item,op);
 if(!instant){
  // At most three physical Pulso cabinets exist. Retain the last three
  // operation IDs so a stale, interrupted visit cannot block a later one.
  const prior=Array.isArray(a.eclipseActive)?a.eclipseActive:[];
  a.eclipseActive=[...prior.slice(-2),{kind,op}];
 }
 return tx;
}
export function skillResult(a,kind,score,at,op){
 const pending=Array.isArray(a.eclipseActive)?a.eclipseActive:[a.eclipseActive].filter(Boolean);
 if(!pending.some(t=>t.op===op&&t.kind===kind))throw Error('Turno ya cerrado.');
 const today=localDay(at),win=roundQuote(kind,score,false,!a.bonusDays?.[kind]||a.bonusDays[kind]<today);
 if(a.balance+win.wc>2147483647)throw Error('Saldo fuera de rango.');
 const tx=post(a,'arcade_result',win.wc,at,'win:'+op,{product:kind,reward:win.wc,prize:win.item});
 if(win.item){
  a.bonusDays={...a.bonusDays,[kind]:today};
  storeGift(a,win.item,op);
 }
 a.eclipseActive=pending.filter(t=>t.op!==op);
 if(!a.eclipseActive.length)delete a.eclipseActive;
 return tx;
}
export function completeGoal(a,key,amount,at){
 if(a.goals?.[key])throw Error('Recompensa ya cobrada.');
 integer(amount,'Premio',1);
 if(a.balance+amount>2147483647)throw Error('Saldo fuera de rango.');
 const tx=post(a,'mission',amount,at,'global:'+key,{reference:'global:'+key});
 a.goals={...a.goals,[key]:true};
 a.generatedMissions+=amount;
 return tx;
}
//# sourceMappingURL=domain.js.map
export function postCash(a,delta,at,operation,reference){
 if(!Number.isSafeInteger(delta)||a.balance+delta<0||a.balance+delta>2147483647)throw Error("Saldo insuficiente o importe fuera de rango.");
 return post(a,delta<0?"cash_withdraw":delta>0?"cash_deposit":"cash_exchange",delta,at,operation,{reference});
}
