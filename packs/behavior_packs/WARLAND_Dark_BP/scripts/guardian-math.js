// En sala de ensayo, unidades de bloque y segundos, +Z hacia el frente del modelo.
// Las posiciones de prueba son relativas al centro del escenario, no a la cámara.
const cut=[0,3.4,7,11.7,16.4,19,22];
export const fase=t=>Math.min(5,Math.max(0,cut.findLastIndex(s=>t>=s)));
const r=(t,a,b)=>{let u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
export function raices(){
 const result=[];
 for(let brazo=0;brazo<10;brazo++){
  if(brazo===2||brazo===7)continue;
  const theta=brazo*Math.PI/5+.16;
  for(let i=0;i<5;i++){
   const d=1.43+i*.68;
   result.push({brazo,i,x:d*Math.sin(theta),z:1.44+d*Math.cos(theta),theta,aviso:7.4+.155*i,inicio:9.25+.155*i,fin:10.38+.155*i});
  }
 }
 return result;
}
const roots=raices();
export function contactoRaiz(x,z,antes,ahora,radio=.3){
 if(ahora<antes||ahora<9.25||antes>11)return false;
 for(const p of roots){
  if(ahora<p.inicio||antes>p.fin)continue;
  const dx=x-p.x,dz=z-p.z;
  const ancho=Math.abs(dx*Math.cos(p.theta)-dz*Math.sin(p.theta)),fondo=Math.abs(dx*Math.sin(p.theta)+dz*Math.cos(p.theta));
  if(ancho<=.21+radio&&fondo<=.34+radio)return true;
 }
 return false;
}
export function contactoPolen(x,z,antes,ahora){
 if(ahora<antes||ahora<13.3||antes>16.37)return false;
 const d=Math.hypot(x,z-2.25),a=Math.atan2(x,z-2.25);
 if(d<1.22||d>5.08)return false;
 const u=(d-1.22)/3.86;
 const t0=Math.max(antes-u*1.19,13.3),t1=Math.min(ahora-u*.66,15.18);
 return t0<=t1&&a>=-.8+1.6*r(t0,13.5,15.4)-.13&&a<=-.8+1.6*r(t1,13.5,15.4)+.13;
}

const ALCANCE_AGUA=6;
function poseMarea(t) {
  t = Number(t);
  if (!isFinite(t)) t = 0;
  if (t < 0) t = 0;
  if (t > 22) t = 22;
  function R(a, b) {
    var u = (t - a) / (b - a);
    if (u < 0) u = 0; else if (u > 1) u = 1;
    return u * u * (3 - 2 * u);
  }
  function H(a, b, c, d) { return R(a, b) * (1 - R(c, d)); }
  var despertar = R(0.24, 2.91), caida = R(19.36, 21.49);
  var F = H(3.3, 4, 6.25, 7), C = H(7.2, 8.91, 9.06, 9.49), S = H(9.05, 9.48, 9.87, 11.29);
  var L = H(11.88, 12.8, 13.18, 13.77), D = H(13.1, 13.67, 14.67, 15.64), W = H(16.33, 17.31, 18.16, 19);
  var A = (t - 3.45) * 1.8;
  var x = 1.29 * Math.sin(A) * F + (-3.8 + 7.6 * R(13.1, 14.76)) * H(11.9, 13.1, 14.76, 16.39);
  var y = 2.69 - 4.25 * (1 - despertar + caida) + 0.184 * Math.sin(2.44 * t)
        + 0.7 * C - 1.87 * S + 0.63 * L - 1.75 * D - 1.55 * W;
  var z = -0.4 + 0.57 * F * Math.cos(A) - 2.32 * L + 1.55 * D;
  var fase = t < 3.4 ? 0 : t < 7 ? 1 : t < 11.7 ? 2 : t < 16.4 ? 3 : t < 19 ? 4 : 5;
  return { x: x, y: y, z: z, fase: fase };
}

// Perfil compartido con el visor y el trazado del paquete de recursos.
// INICIO PERFIL MAREA
const T_INICIO=13.40, T_FIN=14.65, ALTURA_OLA=1.32;
function frenteMarea(t) {
  const u=Math.max(0,Math.min(1,(t-T_INICIO)/(T_FIN-T_INICIO)));
  return -4.8+9.6*u*(1.56-.56*u);
}
// FIN PERFIL MAREA

const SX_ANCHO = 0.2, Z_MIN = -0.09, Z_MAX = 2.14;

// El intervalo barrido evita huecos por redondeo o por un tick lento. Los límites
// son los dos laterales de la cresta, no una proyección infinita de la criatura.
function contactoMarea(x, z, antes, ahora) {
  if (![x,z,antes,ahora].every(Number.isFinite) || antes>ahora || ahora<T_INICIO ||
      antes>T_FIN || z<Z_MIN || z>Z_MAX || Math.abs(x)>5) return false;
  return x >= frenteMarea(antes)-SX_ANCHO-1e-6 && x <= frenteMarea(ahora)+SX_ANCHO+1e-6;
}


function bloque(d,x,y,z) {
  try{return d.getBlock({x,y,z});}catch{return undefined;}
}
function agua(b){
  return b?.typeId==="minecraft:water" || b?.typeId==="minecraft:flowing_water";
}
function aire(b){
  return b?.isAir===true || b?.typeId==="minecraft:air" || b?.typeId==="minecraft:cave_air";
}
const DIR=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const clave=(x,y,z)=>x+","+y+","+z;
function aguaConectada(dim,origen) {
  const x=Math.floor(origen.x),z=Math.floor(origen.z);
  let y=Math.floor(origen.y),impacto=bloque(dim,x,y,z);
  // Solo una semilla. Si el ancla está justo en la superficie, mirar una celda
  // hacia abajo a través de aire, sin saltar suelos, techos ni huecos profundos.
  if(aire(impacto)) impacto=bloque(dim,x,--y,z);
  const red=new Set();
  if(!agua(impacto))return red;
  const pendientes=[[x,y,z,0]],origenId=clave(x,y,z),leidos=new Set([origenId]);
  red.add(origenId);
  for(let i=0;i<pendientes.length;i++) {
    const [a,b,c,n]=pendientes[i];if(n>=ALCANCE_AGUA)continue;
    for(const [dx,dy,dz] of DIR){
      const X=a+dx,Y=b+dy,Z=c+dz,k=clave(X,Y,Z);
      if(leidos.has(k))continue;
      leidos.add(k);
      if(!agua(bloque(dim,X,Y,Z)))continue;
      red.add(k);pendientes.push([X,Y,Z,n+1]);
    }
  }
  return red;
}

// Se exige solapamiento con la altura visible y una trayectoria sin roca.
// Un escalón de un bloque permite la parte superior de la cresta.
function alcanza(dim,p,pos,o,c,s,x,z){
  const pies=pos.y-o.y;
  if(pies>=ALTURA_OLA || pies<=-2)return false;
  let cabeza=pies+1.8;
  if(typeof p.getHeadLocation==="function")cabeza=p.getHeadLocation().y-o.y+0.14;
  const bajo=Math.max(pies,0.04),alto=Math.min(cabeza,ALTURA_OLA);
  if(alto-bajo<.01)return false;
  const y=Math.floor(o.y+(bajo+alto)*.5);
  // Se recorre la misma fila por la que llega la espuma. Un bloque desconocido
  // (chunk no cargado) no da un contacto válido.
  const n=Math.max(1,Math.ceil((x+5)*4));
  let lx,lz;
  for(let i=0;i<=n;i++){
    const u=-5+(x+5)*i/n;
    const X=Math.floor(o.x+c*u+s*z),Z=Math.floor(o.z+s*u-c*z);
    if(lx===X&&lz===Z)continue;
    lx=X;lz=Z;
    const b=bloque(dim,X,y,Z);
    if(!aire(b)&&!agua(b))return false;
  }
  return true;
}

export {poseMarea,aguaConectada,contactoMarea,alcanza,agua,aire,bloque,clave};