import {inPast, PAST} from './past-policy.js';

// Visibility is local to the story zone. The market shares its dimension.
// Never touch a profile, score, team name or inventory to hide a nametag.
export const HIDDEN_NAME='§r';
const LIFETIME=35,active=new Map();
export function inStory(p){
 if(!p.isValid||!inPast(p)||p.hasTag('warland_heart_spectator'))return false;
 const stage=p.getDynamicProperty('warland:first_journey_v1');
 return stage==='guide'||stage==='film'||p.hasTag(PAST.filmTag);
}
export function maskedName(p){
 return p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_lobby_arrival')||inStory(p);
}
export function forgetMask(id){active.delete(id)}
function ours(e,row,now){
 return e&&row.until>=now&&e.amplifier===0&&Math.abs(row.until-now-e.duration)<=2;
}
function hide(p,row,now,viewers){
 const e=p.getEffect('invisibility');
 if(!e||ours(e,row,now)&&e.duration<18){
  p.addEffect('invisibility',LIFETIME,{amplifier:0,showParticles:false});
  row.until=now+LIFETIME;
 }else if(!ours(e,row,now))row.until=-1;
 if(!viewers.length||now<row.next)return;
 // The effect alone leaves worn armour visible to the other cameras.
 // Scope the short mesh mask to the other players, never the user's hands.
 row.next=now+15;
 const others=viewers.filter(q=>q.id!==p.id);
 if(others.length)p.playAnimation('animation.warland.past.visitor',{
  controller:'wl_past_visitor',players:others,blendOutTime:0,stopExpression:'query.any_animation_finished'
 });
}
export function syncVisitors(players,now,restoreName){
 const viewers=[];
 for(const p of players){
  if(!p.isValid)continue;
  if(inPast(p)&&!p.hasTag('warland_heart_spectator'))viewers.push(p);
 }
 for(const p of players)try{
  if(!p.isValid)continue;
  const old=active.get(p.id);
  if(maskedName(p)){
   if(p.nameTag!==HIDDEN_NAME)p.nameTag=HIDDEN_NAME;
   const row=old??{until:-1,next:0};
   active.set(p.id,row);
   if(inStory(p)){hide(p,row,now,viewers);continue}
  }else if(old||p.nameTag===HIDDEN_NAME){
   restoreName(p);active.delete(p.id);
  }
  if(old?.until>=0){
   const e=p.getEffect('invisibility');
   if(ours(e,old,now))p.removeEffect('invisibility');
   old.until=-1;
  }
 }catch(error){
  if(p.isValid&&now%100===0)console.warn('[WARLAND_VISIT] '+String(error));
 }
}
