// Regenerate only the discovery controls; all other HUD controls are left byte-identical.
import fs from 'node:fs';
import {entries} from '../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js';

const path=new URL('../packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json',import.meta.url);
const source=fs.readFileSync(path,'utf8'),ui=JSON.parse(source);
const group=ui.root_panel.modifications[0].value;
const personal=group.find(c=>c.warland_personal_hud).warland_personal_hud;
const prefix='WL_BADGE|',saved='#wl_badge_saved',off=prefix+'OFF';
const data=JSON.parse(JSON.stringify(group.find(c=>c.warland_personal_data).warland_personal_data)
 .replaceAll('#wl_saved',saved).replaceAll('WL_HUD|K0|0',off).replaceAll('WL_HUD|',prefix));
const read=(expr,target='#visible')=>({binding_type:'view',source_control_name:'warland_badge_data',source_property_name:expr,target_property_name:target});
const top={anchor_from:'top_left',anchor_to:'top_left'};
// One fixed panel per species. Only the root siblings read the saved
// packet. Do not resolve a saved value from grandchildren of a hidden panel.
const icons=entries.filter(([id,,,icon])=>id.startsWith('atlas_')||id.includes(':')&&/^textures\/ui\/(grutas\/|bitacora\/mob_)/.test(icon));
const label={type:'label',...top,localize:false,shadow:true,font_size:'normal',font_scale_factor:.9,layer:3};
// The wallet can remain legible in the room. A discovery portrait
// yields to the full panel and phase announcement until it can resume.
const visibility=structuredClone(personal.bindings);
const gate=visibility.find(b=>b.target_property_name==='#visible');
gate.source_property_name="("+gate.source_property_name+" and ((#hud_title_text_string - 'WL_SALA') = #hud_title_text_string) and (not (#hud_title_text_string = '§6FASE II')))";
const plate={type:'panel',size:['100%','100%'],bindings:visibility,controls:[
 {frame:{type:'image',...top,size:[154,34],texture:'textures/ui/warland_personal/discovery',layer:1,bilinear:false}},
 {portrait:{type:'image',...top,texture:'$wl_face',offset:[6,6],size:[22,22],layer:2,bilinear:false}},
 {headline:{...label,offset:[34,6],text:'¡Logro desbloqueado!',color:[1,1,.33]}},
 {species:{...label,offset:[34,19],text:'$wl_species',font_scale_factor:.84,color:[1,1,1]}}
]};
const template={type:'panel',anchor_from:'top_right',anchor_to:'top_right',size:[154,34],offset:[-6,25],layer:45,
 controls:[{plate}]};
const cards=[{warland_badge_data:data}];
const unique=new Set();
for(const [id,name,,texture] of icons){
 if(!/^[\p{L} ]+$/u.test(name)||unique.has(name)||name==='OFF')throw Error('Invalid badge '+name);
 unique.add(name);
 // Literal controls avoid client-specific substitution of a texture and string
 // through multiple panels. The packet binding remains at the sibling level.
 const key='wl_discovery_'+id.split(':').at(-1);
 const panel=JSON.parse(JSON.stringify(template));
 const children=panel.controls[0].plate.controls;
 children[1].portrait.texture=texture;
 if(id.startsWith('atlas_')){
  panel.size=[162,40];
  Object.assign(children[0].frame,{size:[162,40],texture:'textures/ui/warland_personal/biome'});
  Object.assign(children[1].portrait,{offset:[4,4],size:[32,32]});
  children[2].headline.offset=[41,9];children[3].species.offset=[41,22];
 }
 children[2].headline.text=id.startsWith('atlas_')?'¡Bioma descubierto!':'¡Logro desbloqueado!';
 children[3].species.text=name;
 if(name.length>17)children[3].species.font_scale_factor=.76;
 panel.bindings=[read('('+saved+" = '"+prefix+name+"')")];
 cards.push({[key]:panel});
}
const fragment=cards.map(c=>JSON.stringify(c,null,2).replace(/^/gm,'          ')).join(',\n')+',\n';
const marker=name=>'          {\n            "warland_'+name+'": {';
const body=source.replaceAll('\r\n','\n'),end=body.indexOf(marker('heart_death')),start=body.indexOf(marker('badge_data'));
if(end<0||start>end)throw Error('HUD layout has changed');
const first=body.indexOf('  "root_panel": {'),prev=body.indexOf('  "warland_discovery_hud": {');
if(first<0||start<0)throw Error('No HUD root');
const cut=prev>=0&&prev<first?prev:first;
const header='';
const result=body.slice(0,cut)+header+body.slice(first,start<0?end:start)+fragment+body.slice(end);
JSON.parse(result);
fs.writeFileSync(path,source.includes('\r\n')?result.replaceAll('\n','\r\n'):result);
console.log(icons.length+' portraits');
