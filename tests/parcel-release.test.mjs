import test from 'node:test';import assert from 'node:assert/strict';
import {releaseClaim,leaveTeam,canReleaseClaim} from '../packs/behavior_packs/WARLAND_BP/scripts/core.js';
const c=(x,contributor)=>({dimension:'minecraft:overworld',x,z:0,...(contributor?{contributor}:{})});
const team=()=>({id:'team',name:'Team',owner:'leader',members:['leader','member'],invites:{},claims:[c(0,'member'),c(1,'leader'),c(2),c(3),c(4)]});
test('Members may release their own contribution from a remote menu',()=>{const t=team();assert.ok(canReleaseClaim(t,'member',t.claims[0]));assert.equal(releaseClaim(t,'member',c(0)).contributor,'member');leaveTeam(t,'member');assert.deepEqual(t.members,['leader']);assert.equal(t.claims.length,4);});
test('Cannot release teammates or invent authors of legacy claims',()=>{const t=team(),before=JSON.stringify(t);for(const x of [1,2])assert.throws(()=>releaseClaim(t,'member',c(x)),/Solo quien/);assert.equal(JSON.stringify(t),before);assert.throws(()=>releaseClaim(t,'outsider',c(0)),/no perteneces/);});
test('Leaving never silently shrinks protection',()=>{const t=team(),before=JSON.stringify(t);assert.throws(()=>leaveTeam(t,'member'),/liberar 1 parcela/);assert.equal(JSON.stringify(t),before);});
test('Leader can explicitly release a legacy claim and stale release is rejected',()=>{const t=team();releaseClaim(t,'leader',c(2));assert.throws(()=>releaseClaim(t,'leader',c(2)),/ya no pertenece/);assert.equal(t.claims.length,4);});
