import test from 'node:test';
import assert from 'node:assert/strict';
import {assertSmithVisit,visitAction,assertQuota,quotaUsed,creditQuota,protectedSmithPair} from '../src/core/SmithVisit.js';
import {initialSchedule,assertSchedule,countMeteor,smithDue,afterScheduledVisit} from '../src/core/EventSchedule.js';
import {validateCamp} from '../src/core/SmithCamp.js';
test('Visitas: plazos absolutos sobreviven reinicio, aviso finito y cierre antes de abrir UI',()=>{
 const v={id:'A',durationMs:2100000,endsAt:3100000,announced:false,warned:false,short:false};assertSmithVisit(v);
 assert.equal(visitAction(v,1000000),'announce');v.announced=true;
 assert.equal(visitAction(v,2800000),'warn');v.warned=true;assert.equal(visitAction(v,2800001),'none');assert.equal(visitAction(v,3100000),'close');
 const short={...v,short:true,warned:false,durationMs:180000,endsAt:200000};assert.equal(visitAction(short,140000),'warn');
 assert.throws(()=>assertSmithVisit({...v,durationMs:0}));
 const camp={schema:1,phase:'open',token:'A',anchor:{x:0,y:64,z:0},cells:[],next:0,cleaned:[],visit:v};validateCamp(camp);assert.throws(()=>validateCamp({...camp,token:'B'}));
});
test('Cupo: idempotencia, dos éxitos, cancelaciones sin recibo no cuentan; historial acotado sin mutar el original',()=>{
 let q=creditQuota(undefined,'A','a');const original=JSON.stringify(q);assert.equal(quotaUsed(q,'A'),1);
 assert.deepEqual(creditQuota(q,'A','a'),q);q=creditQuota(q,'A','b');assert.equal(quotaUsed(q,'A'),2);assert.equal(JSON.parse(original).visits[0].receipts.length,1);
 assert.throws(()=>creditQuota(q,'A','c'));assert.equal(quotaUsed(q,'B'),0);
 for(let i=0;i<20;i++)q=creditQuota(q,'visit-'+i,'receipt-'+i);assert.equal(q.visits.length,8);assertQuota(q);
 assert.throws(()=>assertQuota({schema:1,visits:[{id:'A',receipts:['x','x']}]}));
});
test('Santuario: cualquier extremo protegido, frontera 15, dimensiones y coste propio no son PvP',()=>{
 const a={x:0,y:64,z:0},p=(id,x,dim='minecraft:overworld')=>({id,typeId:'minecraft:player',location:{x,y:64,z:0},dimension:{id:dim}});
 assert.equal(protectedSmithPair(a,p('a',15),p('b',30)),true);assert.equal(protectedSmithPair(a,p('a',30),p('b',0)),true);
 assert.equal(protectedSmithPair(a,p('a',16),p('b',30)),false);assert.equal(protectedSmithPair(a,p('a',0,'minecraft:nether'),p('b',0,'minecraft:nether')),false);
 assert.equal(protectedSmithPair(a,p('a',0),p('a',0)),false);assert.equal(protectedSmithPair(undefined,p('a',0),p('b',0)),false);
});
test('Programación: automático OFF inicial, visitas ON; contar impacto una vez, validar intervalos y disparador',()=>{
 const s=initialSchedule(1000);assertSchedule(s);assert.equal(s.visits,true);assert.equal(s.smithAuto,false);assert.equal(s.meteorAuto,false);
 s.smithAuto=true;s.smithMode='meteors';s.nextSmith=1000;
 for(let i=0;i<3;i++)assert.equal(countMeteor(s,'m'+i),true);assert.equal(countMeteor(s,'m0'),false);assert.equal(s.completed,3);assert.equal(smithDue(s,1000),true);
 s.visits=false;assert.equal(smithDue(s,1000),false);
 for(const patch of [{meteorHours:0},{smithHours:NaN},{smithMinutes:4},{smithMeteors:1.5},{smithAuto:'true'}])assert.throws(()=>assertSchedule({...s,...patch}));
});

test('Disparador por impactos no impone además las 48 horas del modo temporal',()=>{
 const s=initialSchedule(1000);s.smithAuto=true;s.smithMode='meteors';s.completed=3;
 const next=afterScheduledVisit(s,5000);assert.equal(next.nextSmith,5000);assert.equal(next.completed,0);assert.equal(s.completed,3);
 for(let i=0;i<3;i++)countMeteor(next,'after-'+i);assert.equal(smithDue(next,5001),true);
 next.smithMode='hours';assert.equal(afterScheduledVisit(next,5000).nextSmith,5000+48*3600000);
});
