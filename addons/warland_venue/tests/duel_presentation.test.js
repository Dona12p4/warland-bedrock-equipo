import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync('resource_packs/'+p));
const kinds={
  gorilla:[9,34],coastal_crab:[10,34],geode_colossus:[8,26],
  astral_centipede:[6,32],golden_owl:[10,40],
};
for(const [kind,[start,contact]] of Object.entries(kinds)){
  test(kind+' · acentos del ensayo anclados, acotados y separados de la marcha',()=>{
    const desc=read('entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
    const clips=read('animations/'+kind+'.animation.json').animations;
    const ctl=read('animation_controllers/'+kind+'.json').animation_controllers[desc.animations.motion??desc.animations.movement];
    const rc=read('render_controllers/'+kind+'.json').render_controllers[desc.render_controllers[0]];
    const geo=read('models/entity/'+kind+'.geo.json')['minecraft:geometry'][0];
    const locators=geo.bones.flatMap(b=>Object.keys(b.locators??{}));
    const effect=read('particles/duel_'+kind+'.json').particle_effect;
    assert.equal(desc.particle_effects.duel_accent,effect.description.identifier);
    const texture=readFileSync('resource_packs/'+effect.description.basic_render_parameters.texture+'.png');
    const c=effect.components,uv=c['minecraft:particle_appearance_billboard'].uv;
    assert.deepEqual([texture.readUInt32BE(16),texture.readUInt32BE(20)],uv.uv_size);
    const count=c['minecraft:emitter_rate_instant'].num_particles;
    assert.ok(count<=5&&count>=1);
    assert.equal(c['minecraft:emitter_lifetime_once'].active_time,.05);
    assert.match(rc.overlay_color.a,/v\.wl_blink/);
    assert.ok(desc.scripts.pre_animation.some(s=>s.includes('v.wl_phase == 1 ? 0.19 * math.sin')));
    assert.match(rc.is_hurt_color.a,/v\.wl_raw > 0 .*: this$/);
    assert.ok(desc.scripts.initialize.includes('v.duel_start = -10;'));
    for(const [stage,tick] of [['duel_rage',start],['duel_special',contact]]){
      const clip=clips[desc.animations[stage]],beats=Object.entries(clip.particle_effects);
      assert.ok(beats.some(([t])=>Math.round(Number(t)*20)===tick));
      assert.ok(count*beats.length<=25);
      assert.ok(ctl.states[stage].blend_transition<=.16);
      for(const [t,fx] of beats){
        assert.ok(Number(t)>0&&Number(t)<clip.animation_length);
        assert.equal(fx.effect,'duel_accent');
        assert.equal(fx.bind_to_actor,false);
        assert.equal(locators.filter(name=>name===fx.locator).length,1);
      }
    }
    for(const [id,clip] of Object.entries(clips)){
      if(!id.includes('.duel_'))assert.ok(!Object.values(clip.particle_effects??{}).some(f=>f.effect==='duel_accent'));
    }
  });
}
