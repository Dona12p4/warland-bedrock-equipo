import test from 'node:test';import assert from 'node:assert/strict';
import {chunkAt,canAccess,claimLand} from '../packs/behavior_packs/WARLAND_BP/scripts/core.js';
import {claimBounds,areaBounds,prepareSelection,confirmSelection,selectionStatus,outlineSegments,connectedArea,availableContribution,selectedArea} from '../packs/behavior_packs/WARLAND_BP/scripts/territory-selection.js';
const c=(x=0,z=0,dimension='o')=>({dimension,x,z});
function fixture(members=['p','q','r']){const a={id:'a',name:'A',owner:'p',members:[...members],claims:[],invites:{}},b={id:'b',name:'B',owner:'other',members:['other'],claims:[],invites:{}};const teams=[a,b],select=(owner='p',anchor=c(),view=false)=>prepareSelection(teams,owner,anchor,70,1000,view),confirm=(s,owner=s.owner,persist=()=>{})=>confirmSelection(teams,s,owner,s.claim.dimension,{x:s.claim.x*16,z:s.claim.z*16},1,persist);return {a,b,teams,select,confirm};}
test('Una persona aporta 1024 bloques²; el contorno coincide con los chunks negativos',()=>{
 const {a,select,confirm}=fixture();const s=select('p',chunkAt('o',-.01,16));assert.equal(s.additions.length,4);assert.equal(a.claims.length,0);
 assert.deepEqual(areaBounds(s.area),{minX:-16,maxX:16,minZ:16,maxZ:48});assert.equal(outlineSegments(s.area,70).length,16);
 confirm(s);assert.equal(a.claims.length*256,1024);assert.ok(a.claims.every(c=>c.contributor==='p'));
});
test('Dos aportes juntos suman 2048 bloques² sin mover lo ya protegido',()=>{
 const {a,select,confirm}=fixture();confirm(select());const original=structuredClone(a.claims),s=select('q');
 assert.equal(s.action,'expand');assert.equal(s.additions.length,4);assert.equal(s.area.length,8);confirm(s);
 assert.deepEqual(a.claims.slice(0,4),original);assert.equal(a.claims.length*256,2048);assert.equal(connectedArea(a.claims,c()).length,8);
 const b=areaBounds(s.area);assert.equal((b.maxX-b.minX)*(b.maxZ-b.minZ),2048);
});
test('Dos lugares separados comparten miembros sin proteger el espacio intermedio',()=>{
 const {a,teams,select,confirm}=fixture(['p','q']);confirm(select('p'));const s=select('q',c(20,20));assert.equal(s.action,'new');confirm(s);
 assert.equal(a.claims.length*256,2048);assert.equal(connectedArea(a.claims,c()).length,4);assert.equal(connectedArea(a.claims,c(20,20)).length,4);
 for(const id of ['p','q'])for(const pos of [0,320])assert.equal(canAccess(teams,id,'o',pos,pos,16),true);
 assert.equal(canAccess(teams,'other','o',320,320,16),false);assert.equal(canAccess(teams,'other','o',160,160,16),true);
});
test('Ni el compañero, ni el líder, ni otro equipo pueden confirmar selección ajena',()=>{
 const {a,teams,select,confirm}=fixture();a.owner='q';const s=select('p');
 for(const id of ['q','r','other'])assert.throws(()=>confirm(s,id),/Solo quien colocó/);assert.equal(a.claims.length,0);confirm(s);assert.equal(a.claims.length,4);
});
test('Repetir selección no multiplica cupo aunque queden aportes de compañeros',()=>{
 const {a,teams,select,confirm}=fixture();const s=select();let writes=0;confirm(s,'p',()=>writes++);
 assert.throws(()=>confirm(s,'p',()=>writes++),/Ya protegido/);assert.equal(writes,1);assert.equal(availableContribution(a,'p'),0);
 for(const anchor of [c(),c(20,20)]){const again=select('p',anchor);assert.equal(selectionStatus(teams,again,'p').kind,'blocked');assert.throws(()=>confirm(again),/aportaste/);}
 assert.equal(a.claims.length,4);assert.equal(availableContribution(a,'q'),4);
});
test('Dos aportes simultáneos del mismo equipo se suman incluso con la misma selección',()=>{
 const f=fixture(['p','q']),p=f.select(),q=f.select('q',c(20,20));f.confirm(p);f.confirm(q);assert.equal(f.a.claims.length,8);
 const g=fixture(['p','q']),p2=g.select(),q2=g.select('q');g.confirm(p2);g.confirm(q2);assert.equal(q2.action,'expand');assert.equal(g.a.claims.length,8);
 assert.equal(g.a.claims.filter(x=>x.contributor==='q').length,4);
 assert.equal(connectedArea(g.a.claims,c()).length,8);
 assert.equal(new Set(g.a.claims.map(v=>v.x+','+v.z)).size,8);
});
test('El aporte revalida vecinos y no deja un alta parcial',()=>{
 const {a,b,teams,select,confirm}=fixture();const s=select();claimLand(teams,b,c(1,0));let writes=0;
 assert.throws(()=>confirm(s,'p',()=>writes++),/ocupado/);assert.equal(a.claims.length,0);assert.equal(writes,0);
});
test('Un anillo de vecinos impide ampliar, pero permite elegir otro lugar',()=>{
 const {a,b,teams,select,confirm}=fixture(['p','q']);confirm(select());for(const v of [c(-2,0),c(3,0),c(0,-2),c(0,3)])claimLand(teams,b,v);
 const s=select('q');assert.equal(selectionStatus(teams,s,'q').kind,'blocked');assert.throws(()=>confirm(s),/espacio contiguo/);
 confirm(select('q',c(20,20)));assert.equal(a.claims.length,8);
});
test('Terrenos antiguos sin autor conservan datos y descuentan cupo',()=>{
 const {a,select,confirm}=fixture(['p']);const old=c(-1,-1);a.claims.push(old);const s=select('p',c(-1,-1));assert.equal(s.additions.length,3);confirm(s);
 assert.deepEqual(a.claims[0],old);assert.equal(a.claims[0].contributor,undefined);assert.equal(a.claims.length,4);
 a.members.push('q');const q=select('q',c(-1,-1));assert.equal(q.additions.length,4);confirm(q);assert.equal(a.claims.length,8);
});
test('Liberar parte devuelve solo esa superficie al aportante',()=>{
 const {a,select,confirm}=fixture(['p']);confirm(select());a.claims.splice(0,1);assert.equal(availableContribution(a,'p'),1);
 const s=select('p',c(20,20));assert.equal(s.additions.length,1);confirm(s);assert.equal(a.claims.length,4);
});
test('La vista une parcelas contiguas y no ofrece confirmación de nueva superficie',()=>{
 const {a,teams,select,confirm}=fixture(['p','q']);confirm(select());confirm(select('q'));const s=select('p',c(),true);
 assert.equal(selectedArea(teams,s).length,8);assert.equal(s.additions.length,0);assert.equal(selectionStatus(teams,s,'p').kind,'owned');assert.throws(()=>confirm(s),/Ya protegido/);
 a.claims=[];assert.equal(selectedArea(teams,s).length,0);
});
test('Contorno irregular exacto: conserva entrantes y elimina divisiones internas',()=>{
 const lines=outlineSegments([c(),c(1,0),c(0,1)],70),base=lines.filter(l=>l.y===70&&!l.buffer&&l.effect!=='post');
 assert.ok(base.some(l=>l.effect==='z'&&l.x===16&&l.z===24));assert.ok(base.some(l=>l.effect==='x'&&l.z===16&&l.x===24));
 assert.ok(!base.some(l=>l.effect==='z'&&l.x===16&&l.z===8));
 const one=outlineSegments(c(),70);assert.equal(one.filter(l=>l.buffer).length,4);assert.ok(one.filter(l=>l.buffer).every(l=>l.half===24));
});
test('Suma exacta hasta diez personas; rectángulos compactos de 16 emisores',()=>{
 const members=Array.from({length:10},(_,i)=>'p'+i),{a,select,confirm}=fixture(members);
 for(const [i,id]of members.entries()){const s=select(id);assert.equal(s.additions.length,4);confirm(s);assert.equal(a.claims.length,(i+1)*4);assert.equal(outlineSegments(s.area,70).length,16);}
});
test('Caducidad, dimensión, distancia y cambio de equipo rechazan sin guardar',()=>{
 const {a,b,teams,select,confirm}=fixture();const s=select();
 for(const [dim,pos,time,pattern]of [['o',{x:0,z:0},1001,/caducó/],['n',{x:0,z:0},0,/dimensión/],['o',{x:81,z:0},0,/Acércate/]])assert.throws(()=>confirmSelection(teams,s,'p',dim,pos,time,()=>{}),pattern);
 a.members=a.members.filter(id=>id!=='p');b.members.push('p');assert.throws(()=>confirm(s),/equipo cambió/);assert.equal(a.claims.length,0);
});
test('Fallo al guardar revierte el aporte completo y permite reintentar',()=>{const {a,select,confirm}=fixture();const s=select();assert.throws(()=>confirm(s,'p',()=>{throw Error('storage');}),/storage/);assert.equal(a.claims.length,0);assert.equal(s.confirmed,undefined);confirm(s);assert.equal(a.claims.length,4);});

test('El delimitador muestra solo la zona real sin desactivar la separación',()=>{
 const {select,confirm}=fixture(), s=select();
 const lines=outlineSegments(s.area,70,false);
 assert.equal(lines.length,12);
 assert(lines.every(l=>!l.buffer));
 confirm(s);
 assert.equal(selectionStatus(fixture().teams,s,'other').kind,'blocked');
});

test('Claims from separate teams race at the same coordinates, partial overlap or shared margin',()=>{
 for (const offset of [-2,-1,0,1,2])for (const first of ['p','other']){
  const f=fixture(),a=f.select('p',c(-100,-50)),b=f.select('other',c(-100+offset,-50));
  const winner=first==='p'?a:b,loser=winner===a?b:a;
  f.confirm(winner);const saved=JSON.stringify(f.teams);
  assert.throws(()=>f.confirm(loser),/ocupado/);assert.equal(JSON.stringify(f.teams),saved);
 }
});
test('An aimed rival margin cannot be bypassed by auto-expanding in another direction',()=>{
 const f=fixture();f.confirm(f.select());f.confirm(f.select('other',c(3,0)));
 assert.throws(()=>f.confirm(f.select('q',c(2,0))),/ocupado/);
 f.confirm(f.select('q',c(0,0)));assert.equal(f.a.claims.length,8);
});
test('A repeated same-team preview in the same tick only grants one extension per author',()=>{
 const f=fixture(), picks=['p','q','r'].map(id=>f.select(id));let saves=0;
 for(const s of picks){f.confirm(s,s.owner,()=>saves++);assert.throws(()=>f.confirm(s,s.owner,()=>saves++));}
 assert.equal(connectedArea(f.a.claims,c()).length,12);assert.equal(saves,3);
});
