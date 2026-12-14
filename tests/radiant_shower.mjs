import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextStreak,previewStreaks,SHOWER_TICKS} from '../packs/behavior_packs/WARLAND_Venue_BP/scripts/events/meteor/RadiantShower.js';
import {impactTick,visualPositionForEvent} from '../packs/behavior_packs/WARLAND_Venue_BP/scripts/events/meteor/PresentationPlan.js';

const scene=()=>({phase:'falling',impactV3:true,obliqueEntry:true,fallHeight:120,sceneWarmupTicks:40,center:{x:-56,y:67,z:127}});
const ticks=[1,2,3,4,6,7,9,21,22,23,24,26,27,29,30];
test('lluvia panorámica por encima de la mirada, incluso al alejarse del punto de partida',()=>{
    const eye={x:-91,y:100,z:0};
    for(const yaw of [0,-90,90,180,35]){
        const shots=previewStreaks(eye,yaw,320),sectors=new Set();
        assert.equal(shots.length,270);
        for(const {start,end} of shots){
            assert.ok(start.y<=319 && start.y-end.y>8 && end.y>eye.y+42);
            sectors.add(Math.floor(Math.atan2(start.x-eye.x,start.z-eye.z)*4/Math.PI));
        }
        assert.equal(sectors.size,8);
        assert.ok(shots.at(-1).tick>=210&&shots[0].tick===1);
    }
    assert.deepEqual(previewStreaks(eye,0,125),[]);
});
test('dos ráfagas por caída y sin ráfagas durante el fundido o el impacto',()=>{
    const e=scene(), times=[], other=scene();
    for(let tick=-40;tick<=120;tick++){
        let shot=nextStreak(e,tick);
        assert.deepEqual(nextStreak(other,tick),shot);
        assert.equal(nextStreak(e,tick),undefined);
        if(shot) times.push(tick);
    }
    assert.deepEqual(times,ticks);
    assert.ok(times.at(-1)+SHOWER_TICKS<=impactTick(e)-e.sceneWarmupTicks-10);
    assert.equal(nextStreak(e,1),undefined);
    assert.equal(nextStreak({...e,impactV3:false},1),undefined);
    assert.equal(nextStreak({...e,phase:'building'},1),undefined);
});
test('trayectorias laterales detrás del actor y con margen sobre agua o roca',()=>{
    for(const offset of [{x:18,z:18},{x:-18,z:18},{x:0,z:2},{x:24,z:24}]){
        for(const fallHeight of [120,80,54]){
            const e=Object.freeze({...scene(),fallHeight,fluidSurfaceY:71});
            for(const t of ticks){
                const s=nextStreak(e,t,offset);
                assert.ok(s.start.y>s.end.y&&s.end.y>=101);
                for(const [at,point] of [[t,s.start],[t+SHOWER_TICKS,s.end]]){
                    const p=visualPositionForEvent(e,e.sceneWarmupTicks+at);
                    const dx=p.x-e.center.x-offset.x,dz=p.z-e.center.z-offset.z;
                    assert.ok(((point.x-p.x)*dx+(point.z-p.z)*dz)/Math.hypot(dx,dz)>11.99);
                }
            }
        }
    }
});
test('recuperar a mitad de la toma no produce una lluvia acumulada',()=>{
    const e=scene();
    assert.equal(nextStreak(e,17),undefined);
    assert.ok(nextStreak(e,21));
    assert.equal(nextStreak(e,6),undefined);
    assert.equal(nextStreak({...scene(),fluidSurfaceY:220},1),undefined);
});
test('presupuesto y desvanecimiento de las partículas, sin efectos secundarios',()=>{
    let perShot=0;
    for(const kind of ['cabeza','cola']){
        const file=new URL('../packs/resource_packs/WARLAND_Venue_RP/particles/radiante_'+kind+'.json',import.meta.url);
        const {description,components:c}=JSON.parse(readFileSync(file,'utf8')).particle_effect;
        assert.equal(description.identifier,'warland_meteor:radiante_'+kind);
        assert.equal(description.basic_render_parameters.material,'particles_add');
        assert.equal(c['minecraft:particle_lifetime_expression'].max_lifetime,'variable.wl_life');
        assert.ok(c['minecraft:emitter_lifetime_once'].active_time<=0.05);
        assert.equal(c['minecraft:particle_appearance_tinting'].color.gradient['1.0'][3],0);
        assert.ok(!Object.keys(c).some(key=>/collision|event|steady|looping/.test(key)));
        perShot+=c['minecraft:emitter_rate_instant'].num_particles;
    }
    const peak=Math.max(...ticks.map(t=>ticks.filter(a=>a<=t&&a+SHOWER_TICKS>t).length));
    assert.ok(peak*perShot<=120);
});
