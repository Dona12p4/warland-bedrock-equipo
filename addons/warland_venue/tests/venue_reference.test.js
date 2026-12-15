import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {RIFT_ENCHANTMENTS} from '../src/core/RiftEnchantments.js';
import {equipmentGuide} from '../src/config/EquipmentGuide.js';

const engine='data:text/javascript,'+encodeURIComponent(`
  export const world={properties:new Map(),writes:0,fail:false,
    getDynamicProperty(key){return this.properties.get(key);},
    setDynamicProperty(key,value){
      if(this.fail)throw Error('almacenamiento no disponible');
      this.writes++;this.properties.set(key,value);
    }};
`);
registerHooks({resolve(name,context,next){return name==='@minecraft/server'?{url:engine,shortCircuit:true}:next(name,context);}});
const {world}=await import('@minecraft/server');
const {recordVenueEventStart,recentVenueEventsText}=await import('../src/bedrock/RecentVenueEvents.js');
const key='warland_venue:recent_events';

test('Historial de inicios conserva seis entradas, orden y ninguna información personal',()=>{
  const before=Date.now;
  Date.now=()=>Date.UTC(2026,11,13,17,25);
  try{
    recordVenueEventStart('meteor','meteor_1');
    recordVenueEventStart('smith','42-1');
    recordVenueEventStart('rift','usgl7');
    recordVenueEventStart('colossi','42-1','gorilla');
    recordVenueEventStart('meteor','meteor_2');
    recordVenueEventStart('colossi','45-1','coastal_crab');
    recordVenueEventStart('colossi','45-1','coastal_crab');
    recordVenueEventStart('rift','usgl8');
    recordVenueEventStart('smith','nombre de jugador');

    const {schema,starts}=JSON.parse(world.properties.get(key));
    assert.equal(schema,1);assert.equal(world.writes,7);
    assert.deepEqual(starts.map(e=>e.token),['usgl8','45-1','meteor_2','42-1','usgl7','42-1']);
    assert.ok(starts.every(e=>Object.keys(e).every(k=>['token','kind','at','species'].includes(k))));
    assert.deepEqual(recentVenueEventsText().split('\n').map(x=>x.split(' · ')[1]),[
      'Grietas del Vacío','Crustáceo costero','Meteorito astral','Gorila de la selva','Grietas del Vacío','Herrero Nómada'
    ]);
    assert.match(recentVenueEventsText(),/^2026-12-13 17:25 UTC/);
    assert.doesNotMatch(recentVenueEventsText(),/meteor_2|45-1|nombre de jugador/);
  }finally{Date.now=before;}
});

test('Un fallo del historial nunca afecta a la confirmación del evento ni borra datos',()=>{
  const warn=console.warn;
  console.warn=()=>{};
  try{
    const old=world.properties.get(key);
    world.fail=true;
    assert.doesNotThrow(()=>recordVenueEventStart('meteor','meteor_3'));
    assert.equal(world.properties.get(key),old);
    world.fail=false;
    const corrupt='{"schema":2,"starts":[]}';
    world.properties.set(key,corrupt);
    assert.doesNotThrow(()=>recordVenueEventStart('meteor','meteor_3'));
    assert.equal(world.properties.get(key),corrupt);
    assert.match(recentVenueEventsText(),/no está disponible/);
  }finally{world.fail=false;console.warn=warn;}
});

test('La guía cubre habilidades de ambas manos y todos los encantamientos compatibles',()=>{
  const [weapons,mobility,enchantments]=equipmentGuide;
  assert.ok(weapons.entries.some(e=>e.title.includes('Tótem')&&/principal/.test(e.body)&&/secundaria/.test(e.body)));
  assert.ok(mobility.entries.some(e=>e.title.includes('Céfiros')&&/Saltar/.test(e.body)));
  assert.deepEqual(enchantments.entries.map(e=>e.title.replace(' I–II','')).sort(),Object.values(RIFT_ENCHANTMENTS).sort());
});

test('Historial corrupto: se registra una sola vez, no se sobrescribe y la lectura sigue indicando indisponible',()=>{
  const warn=console.warn,logs=[];console.warn=m=>logs.push(m);
  try{
    const corrupt='{"schema":9';world.properties.set(key,corrupt);const writes=world.writes;
    for(let i=0;i<3;i++){recordVenueEventStart('meteor','meteor_9');recentVenueEventsText();}
    assert.equal(world.properties.get(key),corrupt);assert.equal(world.writes,writes);
    // La etiqueta ya se registró en el test anterior (estado de esquema 2): 6 fallos más no vuelven a avisar.
    assert.equal(logs.length,0);
  }finally{console.warn=warn;}
});
