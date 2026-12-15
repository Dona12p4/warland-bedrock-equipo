import test from 'node:test';import assert from 'node:assert/strict';
import {releaseClaim,leaveTeam,canReleaseClaim,releaseZone,zoneKey} from '../packs/behavior_packs/WARLAND_BP/scripts/core.js';
const c=(x,contributor)=>({dimension:'minecraft:overworld',x,z:0,...(contributor?{contributor}:{})});
const team=()=>({id:'team',name:'Team',owner:'leader',members:['leader','member'],invites:{},claims:[c(0,'member'),c(1,'leader'),c(2),c(3),c(4)]});
test('Members may release their own contribution from a remote menu',()=>{const t=team();assert.ok(canReleaseClaim(t,'member',t.claims[0]));assert.equal(releaseClaim(t,'member',c(0)).contributor,'member');leaveTeam(t,'member');assert.deepEqual(t.members,['leader']);assert.equal(t.claims.length,4);});
test('Cannot release teammates or invent authors of legacy claims',()=>{const t=team(),before=JSON.stringify(t);for(const x of [1,2])assert.throws(()=>releaseClaim(t,'member',c(x)),/Solo quien/);assert.equal(JSON.stringify(t),before);assert.throws(()=>releaseClaim(t,'outsider',c(0)),/no perteneces/);});
test('Leaving frees only the member contribution even with no spare capacity',()=>{
 const t=team();let saved;
 leaveTeam(t,'member',v=>saved=JSON.stringify(v));
 assert.equal(saved,JSON.stringify(t));assert.deepEqual(t.members,['leader']);
 assert.deepEqual(t.claims,team().claims.slice(1));
});
test('Owner hands leadership over without releasing teammate or legacy plots',()=>{
 const t=team();assert.deepEqual(leaveTeam(t,'leader'),[c(1,'leader')]);
 assert.equal(t.owner,'member');assert.deepEqual(t.claims,team().claims.filter(x=>x.x!==1));
 assert.throws(()=>leaveTeam(t,'leader'),/perteneces/);
 leaveTeam(t,'member');assert.equal(t.claims.length,0);assert.equal(t.owner,'');
});
test('Leaving never changes other members when an old claim has no author',()=>{
 const t=team();t.claims.shift();const prev=structuredClone(t.claims);
 leaveTeam(t,'member');assert.deepEqual(t.claims,prev);
});
test('Failure while saving a departure keeps leadership, membership and claims intact',()=>{
 const t=team();const prev=structuredClone(t);
 assert.throws(()=>leaveTeam(t,'leader',()=>{throw Error('storage')}),/storage/);assert.deepEqual(t,prev);
});
test('Old menu confirmation cannot release a newer grant at the very same location',()=>{
 const t=team();const cell=t.claims[0];cell.grant=1;const key=zoneKey([cell]);cell.grant=2;
 assert.throws(()=>releaseZone(t,'member',cell,key,()=>{}),/cambió/);assert.equal(t.claims.length,5);
});
test('Leader can explicitly release a legacy claim and stale release is rejected',()=>{const t=team();releaseClaim(t,'leader',c(2));assert.throws(()=>releaseClaim(t,'leader',c(2)),/ya no pertenece/);assert.equal(t.claims.length,4);});
