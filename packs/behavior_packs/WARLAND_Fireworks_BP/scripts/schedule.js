// A fixed upper bound avoids multiplying the number of rockets by the age of the world.
export const SHOTS = 100;
export const GAP = 4;
export const finalNight = (day,time) => day%365===364 && time>=12000 && time<18000;
export const anniversary = (day,time) => day%365===364 && time>=18000 && time<18100 ? (day+1)/365 : 0;
export function partyCenters(positions) {
    const centers=[];
    for (const p of positions) {
        if (!centers.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<64)) centers.push(p);
    }
    return centers;
}
