// Rules use Bedrock ticks. Durations outside combat are tracked by the runtime.
const heads={raiz:'capucha',brasa:'casco',eco:'yelmo',corona:'diadema'};
const boots=new Map(Object.keys(heads).map(k=>['warland:botas_'+k,k]));
export function suitAt(get){
 const s=boots.get(get('Feet'));
 if(!s||get('Head')!=='warland:'+heads[s]+'_'+s||get('Chest')!=='warland:coraza_'+s||get('Legs')!=='warland:grebas_'+s)return;
 return s;
}
export function damageFactor(s,cause,aura){
 if(s==='raiz'&&cause==='fall')return .75;
 if(s==='brasa'){
  if(cause==='lava')return .7;
  if(['fire','fireTick','campfire','soulCampfire','magma'].includes(cause))return .4;
 }
 return aura ? .90 : 1;
}
export function rootHit(state,t){
 if(t<state.cool||state.hits.at(-1)===t)return false;
 state.hits=state.hits.filter(n=>t-n<100);
 state.hits.push(t);
 if(state.hits.length<3)return false;
 state.hits=[];state.cool=t+900;return true;
}
export function stoke(state,t,charge){
 if(charge<1||t<state.cool||state.last===t)return false;
 state.last=t;
 if(++state.heat<6)return false;
 state.heat=0;state.cool=t+500;return true;
}
export function sneakEdge(state,t){
 if(t<state.cool||state.tap===t)return false;
 if(t-state.tap<=10){state.tap=-100;state.cool=t+1200;return true;}
 state.tap=t;return false;
}
