// Estudio del aviso de configuración. Reloj musical en segundos.
function makeNotice(create){
 const W=640,H=360,CX=W/2,pi=Math.PI,TAU=pi*2;
 const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,f)=>a+(b-a)*f;
 function S(a,b,t){let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
 const out=x=>1-(1-clamp(x))**3,win=(a,b,c,d,t)=>S(a,b,t)*(1-S(c,d,t));
 const glint=(a,w,t)=>Math.exp(-(((t-a)/w)**2));
 let r=173719;
 const rand=()=>((r=Math.imul(r,1664525)+1013904223>>>0)/4294967296);
 const lerpColor=(a,b,f)=>'rgb('+a.map((v,i)=>Math.round(mix(v,b[i],clamp(f)))).join(',')+')';
 const box=(c,x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)};
 const alpha=(c,v,paint)=>{if(v<=.001)return;c.save();c.globalAlpha*=clamp(v);paint();c.restore()};
 const gradient=(c,x,y,ex,ey,stops)=>{let g=c.createLinearGradient(x,y,ex,ey);for(let [n,v]of stops)g.addColorStop(n,v);return g};
 function halo(c,x,y,w,h,col,a=1){
  if(a<.001||w<.01||h<.01)return;
  c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=clamp(a);
  let g=c.createRadialGradient(0,0,0,0,0,1);
  for(let [u,v]of [[0,1],[.19,.75],[.47,.31],[.75,.075],[1,0]])g.addColorStop(u,'rgba('+col+','+v+')');
  box(c,-1,-1,2,2,g);c.restore()
 }
 function stroke(c,pts,col,w=1,close=false){
  c.beginPath();for(let [x,y] of pts)c.lineTo(x,y);if(close)c.closePath();c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 function poly(c,pts,f){c.beginPath();for(let [x,y]of pts)c.lineTo(x,y);c.closePath();c.fillStyle=f;c.fill()}
 function diamond(c,x,y,s,col){poly(c,[[x-s,y],[x,y-s],[x+s,y],[x,y+s]],col)}
 function star(c,x,y,s,a=1,tint='#ffdc86'){
  alpha(c,a,()=>{halo(c,x,y,3.6*s,3.6*s,'255,156,51',.28);
  poly(c,[[x,y-s],[x+s*.175,y-s*.19],[x+s*.76,y],[x+s*.175,y+s*.19],[x,y+s],[x-s*.175,y+s*.19],[x-s*.76,y],[x-s*.175,y-s*.19]],tint);
  diamond(c,x,y,s*.28,'#fffce6')})
 }
 // Hand-drawn proportional pixel type. Integer blits at display resolution.
 const type={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110f',
 H:'1111111f111111',I:'07020202020207',J:'0701010101110e',K:'11121418141211',L:'1010101010101f',M:'111b1515111111',N:'11191513111111',
 O:'0e11111111110e',P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',U:'1111111111110e',
 V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',Y:'11110a04040404',Z:'1f01020408101f',
 a:'00000e010f110f',b:'10101e1111111e',c:'00000f1010100f',d:'01010f1111110f',e:'00000e111f100e',f:'0304040e040404',g:'00000f11110f010e',
 h:'10101e11111111',i:'01000101010101',j:'0100010101010106',k:'10101214181412',l:'02020202020201',m:'00001a15151515',n:'00001e11111111',
 o:'00000e1111110e',p:'00001e11111e1010',q:'00000f11110f0101',r:'00000b0c080808',s:'00000f100e011e',t:'04040e04040403',
 u:'0000111111110f',v:'00001111110a04',w:'0000111115150a',x:'0000110a040a11',y:'00001111110f010e',z:'00001f0204081f',
 '0':'0e11131519110e','1':'02060202020207','2':'0e11010204081f','3':'1e01010601011e','4':'02060a1f020202','5':'1f101e0101011e','6':'0e10101e11110e','7':'1f010204080808','8':'0e11110e11110e','9':'0e11110f01010e',
 ' ':'00','%':'19190204081313','.':'00000000000001',',':'0000000000000102','·':'00000001000000',':':'00010000000100','!':'01010101010001','+':'0004041f040400','/':'01010204081010','-':'00000007000000','>':'00080402040800'
 };
 let letters={};
 for(let [k,v]of Object.entries(type)){
  let rows=v.match(/../g).map(x=>parseInt(x,16)), w=k===' '?3:Math.floor(Math.log2(Math.max(...rows)))+1;
  let px=[];rows.forEach((row,y)=>{for(let x=0;x<w;x++)if(row&(1<<(w-1-x)))px.push([x,y])});
  letters[k]={px,w}
 }
 for(const [k,v]of Object.entries({'á':'a','é':'e','í':'i','ó':'o','ú':'u','ñ':'n','Ó':'O','Í':'I'})){
  let {px,w}=letters[v];let h=k===k.toUpperCase()?-2:0;
  letters[k]={w,px:[...px.filter(([x,y])=>v!=='i'||y>0),...(v==='n'?[[0,1],[1,0],[2,0],[3,1],[4,0]]:[[Math.floor(w/2)+1,h],[Math.floor(w/2),h+1]])]}
 }
 function label(c,str,x,y,size,color,anchor='center',gap=1,bold=0,shadow=true){
  const chars=[...str].map(k=>letters[k]||letters[' ']);
  let len=chars.reduce((s,v)=>s+v.w+gap+bold,0)-gap;
  if(anchor==='center')x-=size*len/2;else if(anchor==='right')x-=size*len;
  const sr=(c.getTransform().a||3);
  const snap=t=>Math.round(t*sr)/sr;
  for(const row of (shadow?[1,0]:[0])){
   let u=0;c.fillStyle=row?'rgba(0,0,0,0.86)':color;
   for(const ch of chars){for(const [p,q]of ch.px){
    let a=snap(x+(u+p)*size),b=snap(y+(q+row*.85)*size);
    c.fillRect(a,b,snap(x+(u+p+1+bold)*size)-a,snap(y+(q+row*.85+1)*size)-b)
   }u+=ch.w+gap+bold}
  }return len*size
 }
 // Static speckled background. Moving ash is independent of the text.
 const bg=create(W*2,H*2),bc=bg.getContext('2d');bc.scale(2,2);
 box(bc,0,0,W,H,'#030307');
 halo(bc,320,182,372,269,'43,24,57',.52);
 for(let i=0;i<8200;i++){
  const x=rand()*W,y=rand()*H;
  box(bc,x,y,rand()*1.25+.25,.5,'rgba(175,143,222,'+(rand()*.04)+')')
 }
 const dust=Array.from({length:265},()=>({x:rand()*W,y:rand()*H,d:rand(),v:rand(),a:rand()*TAU,col:rand(),p:rand()}));
 const particles=Array.from({length:118},(_,i)=>({theta:rand()*TAU,ts:rand()*.22,v:rand(),sz:.53+rand()*1.55,l:rand(),p:rand()}));
 function ash(c,t,band){
  for(const p of dust){
   if(Number(p.v<.5)!==band)continue;
   const h=(p.y-t*(1.2+p.v*5.7)+H*9)%H,x=p.x+Math.sin(t*.43+p.a)*6;
   const f=(.45+.55*Math.sin(p.a+t*(.45+p.d))**2)*(.32+.65*p.d)*S(0,18,h)*S(360,342,h);
   const sz=.22+p.d**3*1.3;
   alpha(c,f,()=>{
    if(p.d>.9)halo(c,x,h,sz*4,sz*4,p.col<.42?'231,148,54':'165,127,243',.16);
    if(p.v>.971)star(c,x,h,sz*1.7,.95);
    else box(c,x,h,sz,sz,p.col<.44?'#f3ba69':p.col<.8?'#9777b5':'#e8dcdb')
   })
  }
 }
 function ornament(c,x,y,dir,L,a){
  alpha(c,a,()=>{
   c.save();c.translate(x,y);c.scale(dir,1);
   const g=gradient(c,0,0,L,0,[[0,'#ffe398'],[.58,'#c68b49'],[1,'#422638']]);
   box(c,0,0,L,1,g);box(c,L*.06,2,L*.82,.6,'#6a4850');
   box(c,0,-1,5,3,'#ffda79');diamond(c,8,.5,2,'#ecb251');
   diamond(c,L+5,.5,1.7,'#cf8f42');diamond(c,L+10,.5,.78,'#fff4bc');
   c.restore()
  })
 }
 function frame(c,t){
  for(const a of [-1,1])for(const b of [-1,1]){
   c.save();c.translate(a<0?15:W-15,b<0?15:H-15);c.scale(-a,-b);
   const draw=t=>{const width=55+215*t;
    box(c,12,0,width,.72,gradient(c,12,0,width,0,[[0,'#c78b40'],[.3,'#775039'],[1,'#35212e00']]));
    box(c,5,4,33,.8,'#724332');
    box(c,0,12,.72,118,gradient(c,0,0,0,124,[[0,'#c88b42'],[.4,'#693a2b'],[1,'#37213500']]));
    box(c,4,5,.8,32,'#724332');
    stroke(c,[[0,25],[0,14],[5,14],[5,10],[10,10],[10,5],[14,5],[14,0],[25,0]],'#d19951',1);
    diamond(c,2,2,4,'#b67837');diamond(c,2,2,2.2,'#271225');diamond(c,2,2,.95,'#fff3ae');
    diamond(c,42,4.25,1.3,'#cc9748');diamond(c,4.25,42,1.3,'#cc9748');
   };
   draw(S(4,9,t));c.restore()
  }
 }


 // Large amber setting sun, in 3 independent rings of facets.
 const warm='255,164,36',cool='100,208,255',red='255,102,54';
 function iconSun(c,t,u){
  halo(c,0,0,75,75,warm,.28+.04*Math.sin(3*t));
  let k=out(u*1.36);
  c.save();c.scale(k,k);
  for(let i=0;i<16;i++){
   const f=out((u-.18-i%4*.04)*1.7);
   if(f<=0)continue;
   c.save();c.rotate(i*TAU/16);
   const h=(-27-2*Math.sin(2*t+i*.75))-.06*(1-f);
   const n=(i%2?7:15)*(f);
   box(c,i%2?-1.4:-3,h-n,i%2?2.8:6,n,'#98522b');
   box(c,i%2?-1:-2,h-n-2,i%2?2:4,n,'#ffbd3d');
   box(c,i%2?-.8:-2,h-n-2,i%2?1.6:4,Math.min(n,3),'#fff09c');
   if(i%2===0)box(c,-1,h-3,2,5,'#ffdd65');
   c.restore()
  }
  const g=['#592326','#bf5421','#e78017','#ffac17','#ffd437','#ffeb71','#fff4b2','#fffce1'];
  for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++){
   const d=Math.sqrt(x*x+y*y);
   if(d>8.3)continue;
   let idx=d>7.6?(y>1?0:4):d>6.95?(x+y>=0?1:6):d>6.2?(x+y<0?7:3):
    Math.round(5.1-y*.22-x*.09+.4*Math.sin(x*4+y*2+t));
   box(c,x*2.6-1.3,y*2.6-1.3,2.68,2.68,g[Math.min(7,Math.max(0,idx))])
  }
  halo(c,-4,-4,32,32,'255,219,80',.35);
  star(c,-12,-9,5+Math.sin(t*2.6)*2,.96,'#fffcec');
  c.restore()
 }
 function stair(c,x,y,w,h,side,base,hi,r=2){
  box(c,x+r,y,w-2*r,h,base);box(c,x,y+r,w,h-2*r,base);
  box(c,x+r,y,w-2*r,2,hi);box(c,x,y+r,2,h-2*r,hi);
  box(c,x+r,y+h-3,w-2*r,3,side);box(c,x+w-2,y+r,2,h-2*r,side)
 }
 function headphones(c,t,u,volume){
  halo(c,0,-1,78,73,cool,.14+.15*volume);
  // Earpieces and metal rails meet above the moving level meter.
  for(let d of [-1,1]){
   c.save();c.scale(d,1);
   const k=out(u*1.65),j=out((u-.16)*1.7);
   c.save();c.translate(0,-16*(1-k));c.globalAlpha*=k;
   const path=[[0,-33],[14,-33],[14,-30],[21,-30],[21,-25],[26,-25],[26,-18],[30,-18],[30,-10],[32,-10],[32,8]];
   stroke(c,path,'#080c1f',12);
   stroke(c,path,'#394782',9);
   stroke(c,path.map(([x,y])=>[x,y-1.7]),'#7fbde8',6);
   stroke(c,path.map(([x,y])=>[x,y-3.6]),'#e7fbff',2);
   box(c,0,-34,12,4,'#91dfff');
   box(c,0,-28,12,3,'#23375f');
   box(c,27,-8,9,8,'#20162e');box(c,29,-7,6,3,'#ffe093');
   c.restore();
   c.save();c.translate(18*(1-j),-1.4*volume+12*(1-j));c.globalAlpha*=j;
   stair(c,27,2,13,26,'#231d46','#365788','#92d4fb',3);
   box(c,36,9,3,11,'#54dafa');box(c,36,10,2,6,'#d3faff');
   stair(c,21,-1,13,34,'#1b2b4b','#6696c5','#ceeeff',3);
   box(c,24,4,6,18,'#4370ab');box(c,24,21,7,6,'#345181');box(c,24,4,5,4,'#9de6ff');
   stair(c,15,-4,10,39,'#1b162f','#2a345d','#87b0dc',3);
   box(c,17,3,2,24,'#44678f');box(c,15,15,2,10,'#72b8db');
   box(c,21,29,3,3,'#555e94');box(c,39,10,2,9,'#cba360');
   c.restore();c.restore()
  }
  star(c,19,-30,4+Math.sin(t*2),.9,'#e1fdff');
 }
 function meter(c,t,volume){
  for(let i=-2;i<=2;i++){
   const a=1-Math.abs(i)*.21;
   const h=1+Math.round(3*a+volume*9*a+Math.sin(t*10+i*3)*1.8*a);
   box(c,i*5-1.5,9-h,3,2*h,gradient(c,0,9-h,0,9+h,[[0,'#e6feff'],[.42,'#54e2ff'],[1,'#6090eb']]))
  }
 }
 function terrain(c,t,u){
  // Three isometric chunks with a moving highlight across the top grid.
  const f=out(u*1.44);
  c.save();c.scale(.7+.3*f,.7+.3*f);
  halo(c,0,2,70,70,warm,.19);
  for(const [x,y,h]of [[0,-13,14],[-19,-3,14],[19,-3,14],[0,7,14]]){
   const d=12*(1-f);c.save();c.translate(x,y+d);
   poly(c,[[-18,0],[0,9],[0,9+h],[-18,h]],'#98502e');
   poly(c,[[18,0],[0,9],[0,9+h],[18,h]],'#603326');
   for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const px=(i-j)*6,py=(i+j)*3-9;
    const k=(i+j+Math.round(x/19)+Math.round(y/10)+10)%3;
    poly(c,[[px,py],[px+6,py+3],[px,py+6],[px-6,py+3]],['#ffaa53','#f9be69','#ffda8a'][k])
   }
   for(let a=0;a<3;a++)for(const sign of [-1,1]){
    const left=sign*(a*6),top=9-a*3;
    poly(c,[[left,top],[left+6*sign,top-3],[left+6*sign,top+1],[left,top+4]],sign>0?'#dc702f':'#ff9539');
    if(a===1)box(c,left+sign*3-1,top+6,2,3,sign>0?'#81422c':'#bd7139');
   }
   c.restore()
  }
  star(c,-19,-17,3.6+Math.sin(t*3),.93,'#fff1c8');
  star(c,20,-22,2.8+Math.cos(t*3),.83,'#ffcc7b');
  c.restore();
 }
 function audioLines(c,t,volume,u){
  for(let i=-1;i<=1;i+=2){
   c.save();c.scale(i,1);
   for(let a=0;a<3;a++){
    let f=(t*.89+a*.32)%1;
    let x=45+f*33;
    alpha(c,Math.sin(f*pi)*u*(.36+.42*volume),()=>{
     const h=4+volume*7+f*4;
     stroke(c,[[x,-h],[x+3,-h],[x+3,-h*.5],[x+5,-h*.5],[x+5,h*.5],[x+3,h*.5],[x+3,h],[x,h]],'#83dcff',1.3)
    })
   }
   c.restore()
  }
 }
 function ornamentCircle(c,x,y,r,col,a,phi,marks=0){
  alpha(c,a,()=>{
   c.strokeStyle=col;c.lineWidth=.68;
   for(let k=0;k<4;k++){
    c.beginPath();c.arc(x,y,r,phi+k*pi/2+.11,phi+(k+1)*pi/2-.11);c.stroke();
    diamond(c,x+r*Math.cos(phi+k*pi/2),y+r*Math.sin(phi+k*pi/2),1.85,col)
   }
   if(marks)for(let j=0;j<marks;j++){
    const u=j*TAU/marks-phi;let dx=Math.cos(u),dy=Math.sin(u),s=r+(j%4?2:5);
    stroke(c,[[x+(r+1)*dx,y+(r+1)*dy],[x+s*dx,y+s*dy]],col,j%4?.6:1.25)
   }
  })
 }
 function burst(c,t,x,y,tone,width,delay=0){
  if(t<0||t>2.6)return;
  let progress=out(t/1.82);
  ornamentCircle(c,x,y,12+progress*width,tone,.63*(1-progress),t*.5,72);
  for(let k=0;k<particles.length;k++){
   const p=particles[k],j=t-p.ts;
   if(j<=0)continue;
   let phase=clamp(j/(.68+p.l*1.52)),s=out(phase),a=p.theta+delay;
   if(phase>=1)continue;
   let depth=(10+(width*.38+width*.74*p.v)*s);
   let xx=x+Math.cos(a)*depth*1.62, yy=y+Math.sin(a)*depth*.75+phase**2*9;
   alpha(c,(1-phase)**1.6,()=>{
    if(k%5===0)star(c,xx,yy,p.sz*1.6,.81,tone);
    else box(c,xx,yy,p.sz*(1+.64*(1-s)),p.sz,k%4?tone:'#fff7ce')
   })
  }
 }
 function shine(c,t,x,y,w,col){
  let a=glint(0,.27,t);if(a<.001)return;
  halo(c,x,y,w,1.85,col,a*.84);halo(c,x,y,w*.68,11,col,a*.23);
  star(c,x,y,10,a)
 }
 // Emblema de la Bitácora tipografiado con los mismos glifos del aviso.
 function wordmark(c,x,y,sc,shine){
  const name='WARLAND',gap=1.59,bold=.24;
  const width=[...name].reduce((a,k)=>a+letters[k].w+gap+bold,0)-gap;
  let left=x-width*sc*.5;
  const g=gradient(c,0,y-2,0,y+sc*7,[[0,'#fffdea'],[.32,'#fff4bc'],[.48,'#f7dc91'],[.49,'#efbf63'],[1,'#d78e3c']]);
  for(const [i,ch] of [...name].entries()){
   const letter=(off,color)=>label(c,ch,left,y+sc*off,sc,color,'left',1,bold,false);
   if(shine)letter(0,'#fffce2');
   else{letter(.95,'#2a1921');letter(.63,'#593127');letter(.32,'#925531');letter(0,g)}
   left+=sc*(letters[ch].w+gap+bold)
  }
 }
 function tagline(c,t,a){
  const font=1.59,subY=68;
  const ruleY=subY+font*3.5;
  alpha(c,a,()=>{
   const len=label(c,'ANTES DE EMPEZAR',CX,subY,font,'#ffedca','center',2.14,.1);
   for(let sign of [-1,1]){
    const x=CX+sign*(len/2+14);
    star(c,x,ruleY,4.8+.56*Math.sin(t*2),.94);
    ornament(c,x+sign*8,ruleY-.5,sign,94*a,.79)
   }
  });
 }
 function glyph(c,i,t,u,volume){
  let f=out(u*1.48),color=['#dda156','#74bcd6','#e89267'][i];
  ornamentCircle(c,0,0,48*f,color,.45*f,t*(i===1?.095:-.072)+i*.3,36);
  if(i===0)iconSun(c,t,u);
  if(i===1){headphones(c,t,u,volume);audioLines(c,t,volume,f)}
  if(i===2)terrain(c,t,u);
 }
 const heads=['VIDEO','AUDIO','DISTANCIA'];
 const accent=['#ffdb86','#9be9ff','#ffb17f'];
 const words=[
  ['Sube el brillo al 100 %','y mantén visible el HUD.'],
  ['Activa Audio ambiental,','Efectos de sonido, Clima','y Jugadores.'],
  ['Mín. 8 · Máx. 30 chunks','Recomendado: 12 a 16']
 ];
 function fineLine(c,x,y,w,a){
  alpha(c,a,()=>{
   const ink=gradient(c,x,y,x,y+w,[[0,'#49304000'],[.25,'#745147'],[.5,'#b88049'],[.75,'#745147'],[1,'#49304000']]);
   box(c,x,y,.7,w,ink);diamond(c,x+.35,y+w*.5,2.5,'#cb914c');diamond(c,x+.35,y+w*.5,1.4,'#251528')
  })
 }
 function sparkLine(c,x,y,w,a){
  alpha(c,a,()=>{
   box(c,x-w/2,y,w,.7,gradient(c,x-w/2,y,x+w/2,y,[[0,'#6d4f5400'],[.18,'#735047'],[.5,'#ffd587'],[.82,'#735047'],[1,'#6d4f5400']]))
  })
 }


 const buttons=[[150,293,161,34],[329,293,161,34]];
 function key(c,idx,hover,press,t,a=1){
  const [x,y0,w,h]=buttons[idx];let y=y0+(press?2:hover?-1:0);
  const primary=idx===1;
  alpha(c,a,()=>{
   if(primary)halo(c,x+w/2,y+h/2,w*.82,h*1.72,warm,.12+.055*Math.sin(t*2)+(hover?.17:0));
   const top=primary?hover?'#fff8cd':'#ffe197':hover?'#675072':'#372b41';
   const mid=primary?hover?'#ffdf7a':'#f5bc55':hover?'#44374f':'#231e30';
   const edge=primary?'#ffedaf':hover?'#f2cb7a':'#938193',dark=primary?'#874119':'#0d0816';
   box(c,x-1,y-1,w+2,h+4,'#030308');
   box(c,x,y,w,h+1,dark);
   box(c,x,y,w,h-3,edge);
   box(c,x+1,y+1,w-2,h-5,gradient(c,x,y,x,y+h,[[0,top],[.52,mid],[.54,primary?hover?'#ffcf63':'#e8a542':'#211929'],[1,primary?'#d58431':'#191424']]));
   if(primary){
    box(c,x+1,y+1,w-2,1.6,'#fff2bc');
    box(c,x+2,y+h-5,w-4,1,'#ffc261');
    let p=(t-13.26)*.64;
    if(p>0){
     c.save();c.beginPath();c.rect(x+1,y+1,w-2,h-5);c.clip();
     const f=x-35+w*1.5*(p%3.75);poly(c,[[f,y+1],[f+12,y+1],[f-5,y+32],[f-17,y+32]],'#fffadc42');c.restore()
    }
   }
   const col=primary?'#32172a':'#ede1d5';
   const text=primary?'EMPEZAR':'Ajustar primero';
   label(c,text,x+w/2+(primary?-6:6),y+9,primary?1.92:1.55,col,'center',primary?1.42:1,primary?.2:0,!primary);
   if(primary){
    for(let j=0;j<5;j++)box(c,x+w-28+Math.min(j,4-j)*2,y+10+2*j,4,2,col)
   }else{
    c.save();c.translate(x+14,y+15);
    for(let n=0;n<8;n++){box(c,-1,-6,2,3,hover?'#ffe1a3':'#c6ad95');c.rotate(pi/4)}
    for(let h=0;h<2;h++){c.beginPath();c.arc(0,0,h?1.9:4.65,0,TAU);c.fillStyle=h?mid:'#e5c6a6';c.fill()}
    c.restore()
   }
   if(hover){star(c,x-6,y+16,4,.93);star(c,x+w+6,y+16,4,.93)}
  })
 }
 // Every layer is painted directly at its grid coordinates. The resource
 // pack contains no browser, embedded video, or copy of the music here.
 const root=process.env.WARLAND_NOTICE_ART||path.resolve(__dirname,'../../packs/resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora');
 const folder=path.join(root,'aviso');fs.mkdirSync(folder,{recursive:true});
 function sprite(name,x,y,w,h,scale,draw){
  const canvas=create(w*scale,h*scale),ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);ctx.translate(-x,-y);draw(ctx);
  const dir=name==='journey'?root:folder;
  fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'))
 }
 // Draw only the moving parts into strips. Each horizontal run is a native
 // flip_book. A row is never allowed to cross a 2048 px texture boundary.
 const levels=require('./levels.json'),atlas={};
 function film(id,w,h,n,fps,start,draw,loop=null,rest=n-1,hold=0){
  const cols=Math.min(n,Math.floor(2048/w)),rows=Math.ceil(n/cols);
  if(h*rows>2048)throw Error(id+' too large');
  const page=create(w*cols,h*rows),c=page.getContext('2d');
  for(let i=0;i<n;i++){
   c.save();c.translate(i%cols*w,Math.floor(i/cols)*h);
   c.beginPath();c.rect(0,0,w,h);c.clip();c.translate(w/2,h/2);
   draw(c,start+i/fps,i);c.restore()
  }
  fs.writeFileSync(path.join(folder,id+'.png'),page.toBuffer('image/png'));
  atlas[id]={w,h,n,fps,start,cols,loop,rest,hold};
 }
 sprite('journey',0,0,W,H,2,c=>c.drawImage(bg,0,0,W,H));
 sprite('night',0,0,4,4,1,c=>box(c,0,0,4,4,'#020205'));
 sprite('rim',0,0,W,H,2,c=>frame(c,0));
 sprite('rim_long',0,0,W,H,1,c=>{
  for(let a of [-1,1])for(let b of [-1,1]){
   c.save();c.translate(a<0?15:W-15,b<0?15:H-15);c.scale(-a,-b);
   box(c,52,0,230,.72,gradient(c,52,0,282,0,[[0,'#ac6c39'],[.26,'#775039'],[1,'#35212e00']]));
   c.restore()
  }
 });
 sprite('sunset',-128,-48,256,96,1,c=>halo(c,0,0,128,48,'209,125,44',.08));
 sprite('lit',-133,-60,266,120,1,c=>halo(c,0,0,132,59,warm,.15));
 sprite('fog',-122,-108,244,216,1,c=>halo(c,0,0,122,108,warm,.12));
 sprite('shafts',0,0,W,H,1,c=>{
  for(let i=0;i<34;i++){
   const x=(i*83)%816-70, col=(i%3===1?'174,123,69':'110,90,175');
   const g=gradient(c,x,0,x,360,[[0,'rgba('+col+',.044)'],[.42,'rgba('+col+',.007)'],[1,'rgba('+col+',0)']]);
   poly(c,[[x,0],[x+6+(i%4)*7,0],[x-108,335],[x-119-(i%4)*9,335]],g)
  }
 });
 // Two populations of drifting flecks have separate speeds and directions.
 for(let k=0;k<2;k++)sprite(k?'dust_far':'dust',0,0,640,720,1,c=>{
  c.translate(0,0);
  for(let dy of [-360,0,360]){c.save();c.translate(0,dy);ash(c,0,k);c.restore()}
 });
 sprite('glow',0,0,640,360,1,c=>halo(c,320,170,374,234,'97,42,116',.11));
 sprite('light_left',0,0,176,360,1,c=>halo(c,0,156,170,218,'159,68,21',.122));
 sprite('light_right',464,0,176,360,1,c=>halo(c,640,146,162,204,'199,63,53',.093));
 sprite('light_sky',108,0,424,110,1,c=>halo(c,320,0,206,106,'107,122,201',.105));
 sprite('gold',0,0,256,96,1,c=>halo(c,128,48,128,48,warm,1));
 sprite('spark',0,140,640,80,1,c=>shine(c,0,320,180,315,warm));
 sprite('cool',0,140,640,80,1,c=>shine(c,0,320,180,259,cool));
 sprite('pin',-15,-15,30,30,2,c=>star(c,0,0,14,1));
 sprite('horizon',0,178,640,4,2,c=>sparkLine(c,320,180,603,1));
 film('dawn',248,248,50,12,0,(c,t)=>{
  c.scale(248/288,248/288);const f=S(0,1.46,t),R=136*out(f);
  ornamentCircle(c,0,0,R,'#e2a757',.41*f,t*.22,88);
  ornamentCircle(c,0,0,R*.924,'#a3756d',.56*f,-t*.13,0)
 });
 // Fixed glyphs. Their stagger, lift and moving highlight are native UI tracks.
 // The complete word also lives at UV 0,0 for the immediate settings view.
 film('word',400,108,2,1,.48,(c,t,j)=>{
   wordmark(c,0,-3.975*8.55,8.55,j===1)
 },null,0);
 sprite('flourish',-196,-55,392,110,2,c=>{
  for(const v of [-1,1]){
   for(const s of [-1,1])ornament(c,s*10,47*v,s,v<0?64:177,.76);
   star(c,0,47*v+.5,7)
  }
 });
 sprite('under',96,64,448,20,3,c=>tagline(c,5,1));
 for(const [id,start,col,width,delay,w,h] of [
   ['nova',.37,'#ffdc86',184,0,304,162],['rise',3.76,'#ffc253',86,.12,196,104],
   ['wave',7.52,'#abeaff',205,.47,304,162],['ember',10.47,'#ffb06e',74,.35,176,96]]){
  film(id,Math.round(w*.75),Math.round(h*.75),36,16,start,(c,t)=>{c.scale(.375,.375);burst(c,t-start,0,0,col,width,delay)})
 }
 for(let i=0;i<3;i++){
  const id=['video','audio','warning'][i],start=[3.43,7.12,10.12][i];
  // Row zero is a complete independent loop. Even a client which always
  // repeats its first row cannot reach the assembly poses on row one.
  const width=i===1?176:120,count=Math.floor(2048/width);
  film(id,width,120,2*count,i===1?10:8,start,(c,unused,j)=>{
   const t=start+(j<count?1+j/(i===1?10:8):.86*(j-count+1)/count);
   const u=clamp((t-start)/.86),v=levels[Math.floor(t*30)]||.23;
   halo(c,0,0,60,60,[warm,cool,red][i],.07);
   glyph(c,i,t,u,v)
  },0,Math.floor(count/2));
  sprite(id+'_text',-100,199,200,68,3,c=>{
   label(c,heads[i],0,203,1.81,accent[i],'center',1.35,.18);
   words[i].forEach((line,j)=>label(c,line,0,225+15*j,1.315,'#f2e9ee'))
  })
 }
 // Sampled envelope, never microphone data. There is no audio in this atlas.
 film('levels',24,30,levels.length,30,0,(c,t,j)=>{
  c.translate(0,-9);meter(c,t,levels[j]||.23)
 },0,480);
 // Render the build-up of the two keys with per-stroke opacity. Applying
 // opacity to a flattened image darkens the bright edges during the entrance.
 film('keys',366,62,48,30,394/30,(c,t)=>{
  c.translate(-320,-315+13*(1-out((t-13.14)/1.3)));
  alpha(c,S(13.13,14.69,t),()=>{
   key(c,0,false,false,t,S(13.13,13.87,t));
   key(c,1,false,false,t,S(13.29,14.23,t))
  })
 });
 film('gleam',174,38,43,30,13.26,(c,t)=>{
  c.beginPath();c.rect(-79.5,-16,159,29);c.clip();
  const f=-80.5-35+161*1.5*(t-13.26)*.64;
  poly(c,[[f,-16],[f+12,-16],[f-5,15],[f-17,15]],'#fffadc42')
 },0,42,133);
 fs.writeFileSync(path.join(__dirname,'atlas.json'),JSON.stringify(atlas,null,2)+'\n');

 sprite('rule',216,92,8,170,2,c=>fineLine(c,219.5,92,170,1));
 sprite('hint',64,269,512,18,3,c=>{
  for(let sign of [-1,1]){
   sparkLine(c,CX+sign*187,276,117,.82);diamond(c,CX+sign*127,276.25,1.84,'#e3af64')
  }
  label(c,'Usa audífonos a un volumen cómodo.',CX,272,1.24,'#e4cdb3')
 });
 sprite('jewel',224,334,192,22,2,c=>{
  for(let s of [-1,1])ornament(c,CX+s*8,344,s,69,.62);star(c,CX,344.5,4.7)
 });
 for(let i=0;i<2;i++)for(let state of ['rest','over','down']){
  const [x,y]=buttons[i];
  sprite((i?'go_':'set_')+state,x-10,y-4,181,46,3,c=>
    key(c,i,state==='over',state==='down',13,1));
 }
}
const fs=require('node:fs'),path=require('node:path');
makeNotice(require('@napi-rs/canvas').createCanvas);
