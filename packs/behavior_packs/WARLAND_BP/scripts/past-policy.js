export const PAST={dimension:'warland:el_pasado',returnKey:'warland:past_return_v1',filmKey:'warland:past_film_v1',filmTag:'warland_past_film',normalOffset:1024,sound:'warland.past.cinema',duration:63.5,actor:'warland:pasado_coloso',actorAt:{x:361,y:63,z:-770},spawn:{x:353.5,y:63,z:-741.5},entrance:{x:250.5,y:64,z:-782.5},bounds:{x0:208,x1:431,z0:-896,z1:-657}};
// Frame-aligned musical onsets. The first act stays intact for 27.5 seconds;
// the second revisits the same places in ruins, then reveals the actor's back.
const entrance={a:[229,65.6,-782.5],b:[266,67,-782.5],f:[284,67,-783],fov:64};
const fountain={a:[268,70.5,-795],b:[276,70,-800],f:[284,67,-783],fov:64};
const skyline={a:[356,74,-739],b:[353.5,72,-742],f:[245.5,66,-782.5],fov:64};
// Approved three-quarter movie shot; encounter orientation is independent.
const actorView={a:[365.25,70.4,-766.6],b:[365,70.3,-767],f:[361.7,69.6,-774],fov:55};
export const ACTOR_SHOT=6,ACTOR_START=1337/30,ACTOR_VANISH=ACTOR_START+14.4+4/30,ACTOR_DESPAWN=ACTOR_VANISH+1;
export const SHOTS=[
 {t:0,...entrance,memory:true},
 {t:13+23/30,...fountain,memory:true},
 {t:20+19/30,...skyline,memory:true},
 {t:27.5,...entrance,memory:false},
 {t:34+17/30,...fountain,memory:false},
 {t:39+23/30,...skyline,memory:false},
 {t:ACTOR_START,...actorView,memory:false}
];
PAST.duration=ACTOR_START+568/30;
SHOTS.forEach((s,i)=>s.d=(SHOTS[i+1]?.t??PAST.duration)-s.t);
export const pastAdmin=name=>['danielgamersc','hatsudemiku'].includes(String(name).toLowerCase());
// Spawn/hurt callbacks can arrive after a different pack removed the entity.
// A shop visitor is in the physical dimension, outside both historical maps.
export const MARKET=Object.freeze({x:4104,y:160,z:4104});
export const marketZone=v=>!!v&&Math.abs(v.x-MARKET.x-.5)<64&&Math.abs(v.z-MARKET.z-.5)<64;
export function inMarket(e){try{return e?.isValid!==false&&e?.dimension?.id===PAST.dimension&&marketZone(e.location)}catch{return false}}
// One dedicated void chunk. Keep waiting players out of the town, ash, border and soundtrack.
export const vestibule=q=>!!q&&Math.floor(q.x/16)===640&&Math.floor(q.z/16)===512;
export const waitingInPast=p=>p?.isValid&&p.dimension.id===PAST.dimension&&vestibule(p.location);
export const leisureZone=q=>vestibule(q)||!!q&&Math.abs(q.z-8200)<64&&(Math.abs(q.x-8200)<40||Math.abs(q.x-9416)<200);
export function inPast(e){try{return e?.isValid!==false&&e?.dimension?.id===PAST.dimension&&!marketZone(e.location)&&!leisureZone(e.location)}catch{return false}}
export const normalPast=p=>inPast(p)&&p.location.x>900;
export const offsetPoint=(p,normal=false)=>({...p,x:p.x+(normal?PAST.normalOffset:0)});
export function inPastBounds(p){const x=p.x-(p.x>900?PAST.normalOffset:0),b=PAST.bounds;return x>=b.x0&&x<=b.x1&&p.z>=b.z0&&p.z<=b.z1&&p.y>40&&p.y<180;}
export function shotAt(seconds){let i=0;while(i+1<SHOTS.length&&seconds>=SHOTS[i+1].t)i++;return {index:i,shot:SHOTS[i],u:Math.max(0,Math.min(1,(seconds-SHOTS[i].t)/SHOTS[i].d))};}
export const MEMORIES=[[0,27.5]];
export const MEMORY_HEIGHT=256;
export function memoryAt(t){return MEMORIES.some(([a,b])=>t>=a&&t<b)}
export function performanceTime(t){
 if(t<14.4)return t;
 if(t<14.4+4/30-1e-8)return [14.4,15+2/3,16+14/15,18.2][Math.min(3,Math.floor((t-14.4)*30+1e-7))];
 return 19.6+t-(14.4+4/30);
}
export function cameraAt(seconds){
 const {shot:s,u,index}=shotAt(seconds);let position=s.a.map((n,i)=>n+(s.b[i]-n)*u);
 if(index===ACTOR_SHOT){const t=Math.min(1,Math.max(0,performanceTime(seconds-s.t)/24)),k=t*t*(3-2*t);position=s.a.map((n,i)=>n+(s.b[i]-n)*k)}
 const memory=memoryAt(seconds),dy=memory?MEMORY_HEIGHT:0;
 return {position:position.map((x,i)=>x+(i===1?dy:0)),target:s.f.map((x,i)=>x+(i===1?dy:0)),fov:s.fov,memory};
}
export function cameraAnchor(c){
 // Stream the pond and crown together from the midpoint during the rotation.
 if(c.pan)return {x:257.5,y:69+MEMORY_HEIGHT,z:-787.5};
 // Keep the lens and the far end of town within four chunks.
 if(c.position[0]>340&&c.target[0]<260)return {x:301.5,y:c.position[1]-1.6,z:-761.5};
 const [x,y,z]=c.position,[tx,,tz]=c.target,n=Math.hypot(tx-x,tz-z)||1;return {x:x-(tx-x)*6/n,y:y-1.6,z:z-(tz-z)*6/n}}
export function validReturn(s){return !!s&&typeof s.dimension==='string'&&s.dimension!==PAST.dimension&&['x','y','z'].every(k=>Number.isFinite(s.location?.[k]))&&['Survival','Creative','Adventure','Spectator'].map(x=>x.toLowerCase()).includes(String(s.mode).toLowerCase());}
