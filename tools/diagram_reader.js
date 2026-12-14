// Approximate vanilla ingredient symbols. Pack-specific art is embedded as supplied.
function tile(id){
 const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');
 const box=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 function sprite(grid,colors){grid.split('/').forEach((r,y)=>[...r].forEach((v,x)=>{if(v!=='_')box(x,y,1,1,colors[+v])}))}
 const k=id.split('/').pop();
 const dark='#211723',pale='#fffbe2';
 if(k.endsWith('pickaxe')){
  let m=k[0]==='d'?'#46efdf':k[0]==='i'?'#f4ecd7':k[0]==='w'?'#b88d4b':k[0]==='s'?'#a39f95':'#8a7180';
  for(let i=0;i<11;i++){box(1+i,12-i,3,3,dark);box(2+i,13-i,1,1,'#be8545')}
  for(let i=0;i<8;i++){let y=i<5?1:1+i-4;box(i+4,y,3,3,dark);box(12-y,i+3,3,3,dark)}
  for(let i=0;i<8;i++){let y=i<5?1:1+i-4;box(i+5,y+1,1,1,m);box(13-y,i+4,1,1,m)}
 }else if(id.startsWith('textures/blocks/')&&!k.startsWith('flower_')){
  const colors={sand:'#ead593',glass:'#aad6d9',planks_oak:'#bd854e',log_oak:'#745437',glowstone:'#efbe4c',stone_slab_top:'#bbb7ac',cactus_side:'#45822e'};
  box(0,0,16,16,colors[k]||'#858181');
  for(let i=0;i<29;i++)box(i*7%16,(i*i+3*i+Math.floor(i/3))%16,1+i%4,2,i%2?'#1309092a':'#ffffff25');
  const vein={iron_ore:'#f4bc8e',gold_ore:'#ffdb49',copper_ore:'#d68247',coal_ore:'#211c21',lapis_ore:'#21479e',redstone_ore:'#e22b17'}[k];
  if(vein)for(const [x,y] of [[1,3],[6,1],[7,7],[10,10],[3,12],[12,4]]){box(x,y,3,3,'#48383b');box(x,y,3,2,vein)}
  if(k==='planks_oak')for(let i=3;i<16;i+=4)box(0,i,16,1,'#654630');
  if(k==='log_oak')for(let i=1;i<16;i+=3)box(i,0,1,16,'#412f22');
  if(k==='glass'){box(1,1,14,14,'#403734');for(let i=0;i<4;i++)box(3+i,6-i,1,1,'#d5f4f7')}
 }else if(k==='coal'||k.startsWith('raw_')||k==='gold_nugget'||k==='leather'){
  const color={coal:'#393640',raw_copper:'#d98856',raw_gold:'#ffca32',raw_iron:'#ebcbad',gold_nugget:'#ffdc44',leather:'#a95c2a'}[k];
  sprite('///______00000/____00222210/___0233122210/__022222111210/_0221111222210/_0122222212110/_0111221121100/__0111111110/___00111100/_____0000',[dark,k==='coal'?'#251e27':'#73482c',color,k==='coal'?'#6a6670':pale]);
 }else if(['stick','blaze_rod','carrot','reeds','flower_rose','bow'].includes(k)){
  const col={stick:'#9c673c',blaze_rod:'#e8ab16',carrot:'#f38416',flower_rose:'#43882f',reeds:'#85b649',bow:'#a4682f'}[k];
  for(let i=0;i<12;i++){const x=k==='flower_rose'?6:i+1;box(x,13-i,3,2,dark);box(x+1,13-i,1,2,col)}
  if(k==='carrot'){box(8,4,5,5,col);box(12,1,3,5,'#6aa920')}
  if(k==='flower_rose'){box(5,2,6,4,'#f4422f');box(9,7,4,2,'#71ad51')}
  if(k==='reeds'||k==='bow'){for(let i=3;i<14;i++)box(i-1,16-i,1,1,k==='bow'?pale:col)}
 }else if(k==='flower_wither_rose'){
 sprite('_______00/_____00210_00/____0123210210/___01221211210/___0111332210/____011222210/____00111100/______0000/_______40/___440_40___04/____54040__45/_____4540_45/______44045/_______540/_______40/_______40',['#101015','#29252e','#443e46','#62606a','#3b5525','#77863a']);
 }else if(k.includes('shard')){
 sprite('_____________00/____________0130/___________01320/__________013210/_________0133210/________0142210/_______02322210/______01322110/_____01422210/____01322210/___01232110/___0232110/__0142110/__012110/__01100/___00',k[0]==='e'?['#080e1c','#132335','#16444a','#268380','#8de6cc']:['#452160','#7349a7','#a06deb','#d997ff','#ffeefe'])
 }else if(k.endsWith('ingot')){
  let pal=k[0]==='g'?[dark,'#ba670d','#f9a414','#ffe24b',pale]:k[0]==='c'?[dark,'#843927','#ca6745','#ee9671','#ffcc88']:[dark,'#6f6973','#acaab0','#dbdbdb',pale];
  sprite('///________00000/_______0444430/______043333330/_____0433333320/____04333333210/___043333332100/__04333333210/_04444444210/_0333333210/__02222210/___000000',pal)
 }else if(['bone','feather','blaze_powder','carrot_golden','paper','book_normal','phantom_membrane'].includes(k)){
  const col={bone:'#f0ecce',feather:'#e5faff',carrot_golden:'#ffb800',blaze_powder:'#ff7022',paper:'#e4dacf',book_normal:'#92502a',phantom_membrane:'#d2d0b2'}[k];
  for(let i=3;i<13;i++){const n=['paper','book_normal'].includes(k)?3:k==='bone'?1:Math.round(Math.sin((i-2)/11*Math.PI)*2);box(i-n-1,15-i-1,n*2+3,3,dark)}
  for(let i=3;i<13;i++){const n=['paper','book_normal'].includes(k)?3:k==='bone'?1:Math.round(Math.sin((i-2)/11*Math.PI)*2);box(i-n,15-i,n*2+1,1,col);box(i-n,15-i,1,1,pale)}
  if(k==='carrot_golden')box(11,1,3,4,'#a2a02b')
 }else if(k==='potion_bottle_empty'){
  sprite('_____000000/_____011110/______0220/______0220/______0220/_____023320/____02333320/___0233333320/__024333333320/__024333333320/__023333333320/__023333333320/___0233333320/____02222220/_____000000',['#332945','#aa7443','#c8dcff','#5f5575',pale])
 }else if(['compass_item','ender_pearl','string'].includes(k)){
  const pal=k==='string'?[dark,'#726669','#eeeadd',pale]:k==='compass_item'?[dark,'#c5bdb7','#393745','#fa3621']:['#0b2220','#28544c','#218578','#a1efcd'];
  sprite('//_____000000/____01111110/___0122222210/__012222232210/__012233322210/__012232222210/__012222222210/__012222222210/___0122222210/____01111110/_____000000',pal)
 }else{
  const col=k.includes('green')?'#578b27':k.includes('blue')?'#404ede':k.includes('glow')?'#fece55':k==='gunpowder'?'#878790':'#db251c';
  sprite('////________0/_______020/______02310/_____0222210/___002322210/___0232222210/__022222122210/_02212222122210/___0112221100/______0000',[dark,'#553630',col,pale])
 }
 return c
}

const diagrams=data.diagrams,diagramBase='textures/ui/bitacora/',sheet=document.createElement('dialog');
sheet.id='diagram';document.body.append(sheet);
let journey=[],initial=false;
function closeDiagram(){if(sheet.open)sheet.close();journey=[]}
function stepBack(){
 if(journey.length>1){journey.pop();drawDiagram(journey.at(-1));return}
 closeDiagram();
 if(initial&&trail.length)goBack();
 else if(initial&&mobile.matches)closeDetail()
}
sheet.oncancel=e=>{e.preventDefault();stepBack()};
function openDiagram(id,direct=true){
 if(!diagrams[id])return;
 initial=direct;journey=[id];drawDiagram(id)
}
function drawDiagram(id){
 const d=diagrams[id];
 sheet.setAttribute('aria-label',d.product.name);sheet.dataset.id=id;
 sheet.replaceChildren(photo(d.sheet,'surface'));
 const place=(node,[x,y],[w,h])=>{
  Object.assign(node.style,{left:100*x/306+'%',top:100*y/174+'%',width:100*w/306+'%',height:100*h/174+'%'});
  sheet.append(node);return node
 };
 place(photo(diagramBase+'logo','wordmark'),[111,5],[84,17]);
 function control(role,title,icon,act,index){
  let spec=data.layout[role];
  const b=act?button('',act,'part'):el('span','part');
  b.dataset.slot=role;
  if(title)b.setAttribute('aria-label',title);
  const glyph=imgs[icon]?photo(icon):tile(icon);
  const dims=spec.wh;
  Object.assign(glyph.style,{width:100*spec.icon[0]/dims[0]+'%',height:100*spec.icon[1]/dims[1]+'%'});
  b.append(glyph);place(b,[spec.xy[0],spec.xy[1]+index],dims);
  return b
 }
 const exit=button('',closeDiagram,'part quit');exit.setAttribute('aria-label','Cerrar');exit.append(photo(diagramBase+'close'));place(exit,[281,5],[18,18]);
 control('back','Volver',diagramBase+'back',stepBack,0);
 d.cells.forEach((part,i)=>{
  if(part.role==='blank')return;
  const role=/^(origin|input|g[0-8])$/.test(part.role)&&part.view==='fixed'?part.role+'_static':part.role;
  const run=part.view==='fixed'?null:part.view==='build'?()=>{
   if(journey.length===48)journey.shift();journey.push(part.id);drawDiagram(part.id)
  }:part.view==='back'?stepBack:()=>{
   closeDiagram();if(active?.id!==part.id)jump(part.id,false)
  };
  const b=control(role,part.name,part.icon,run,i+1);
  if(part.id)b.dataset.item=part.id
 });
 if(!sheet.open)sheet.showModal();
 (sheet.querySelector('button[data-slot=input],button[data-slot^=g],button[data-slot=origin]')||sheet.querySelector('[data-slot=back]')).focus({preventScroll:true})
}
