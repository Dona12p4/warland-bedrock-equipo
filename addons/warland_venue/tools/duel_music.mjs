import {readFileSync} from 'node:fs';
export const scores=JSON.parse(readFileSync(new URL('../assets/colossi/score.json',import.meta.url),'utf8'));
// Eight bars. Deterministic synthesis from Hydrogen's five independent scores.
export function arrange(song,fury,rate){
  const {root,bass,drums,bpm,kind}=song,notes=fury?song.fury:song.melody;
  const beat=60/bpm,tau=Math.PI*2,data=new Float32Array(Math.round(rate*32*beat));
  const crystal=kind==='geode_colossus',desert=kind==='astral_centipede',owl=kind==='golden_owl',surf=kind==='coastal_crab';
  let seed=bpm,noise=0;
  function note(when,n,duration,volume,voice){
    const start=Math.round(rate*when*beat),len=Math.round(rate*duration*beat),f=440*2**((n-69)/12);
    const attack=voice==='pad'?.2:voice==='wind'?.045:.006;
    for(let i=0;i<len&&i+start<data.length;i++){
      const t=i/rate,u=i/len,a=tau*t*f,v=a+.075*Math.sin(t*tau*4.8);
      let s=0,gain=Math.min(1,t/attack)*Math.min(1,(1-u)*5);
      if(voice==='pad')s=.7*Math.sin(v)+.32*Math.sin(a*1.005)+.22*Math.sin(a*2.003);
      if(voice==='bass')s=(Math.sin(a)+.35*Math.sin(2*a)+.21*Math.sin(3*a))*Math.exp(-1.9*u);
      if(voice==='wind')s=(Math.sin(v)+.14*Math.sin(2*v)+.11*Math.sin(3*v))*Math.cos(u*1.4);
      if(voice==='bell')s=(Math.sin(a)+.38*Math.sin(a*2.01)+.18*Math.sin(a*4.12))*Math.exp(-4.3*u);
      if(voice==='wood')s=(Math.sin(a)+.48*Math.sin(a*3.96)+.15*Math.sin(a*6.1))*Math.exp(-6*u);
      if(voice==='lute')s=(Math.sin(v)+.4*Math.sin(v*2)+.3*Math.sin(a*3.01)+.18*Math.sin(a*5))*Math.exp(-4*u);
      if(voice==='skin'||voice==='shaker'){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const raw=seed/2147483648-1;noise=noise*.81+raw*.19;
        s=voice==='shaker'?(raw-noise)*Math.exp(-7*u):
          (Math.sin(a+2.8*(1-Math.exp(-80*t)))+.37*Math.sin(1.49*a)+noise)*Math.exp(-5*u);
      }
      data[i+start]+=s*gain*volume;
    }
  }
  const voice=crystal?'bell':desert?'lute':owl?'wind':surf?'lute':'wood';
  for(let bar=0;bar<8;bar++){
    const b=bar*4,n=root+bass[bar];
    note(b,n,3.94,.13,'pad');note(b,n+7,3.75,.08,'pad');
    if(owl||surf)note(b+.18,n+19,3.5,.045,'pad');
    for(let j=0;j<8;j++){
      const time=b+j*.5,accent=drums[(bar%2)*8+j],m=notes[(bar%4)*8+j];
      if(j===0||j===4||fury&&j===6)note(time,n+(j===4?7:0),1.7,.22,'bass');
      if(accent&1)note(time,j?39:34,.9,owl?.13:.28,'skin');
      if(accent&2){note(time,49,.55,.13,'skin');note(time,0,.28,.07,'shaker');}
      if(fury&&j%2)note(time+.25,0,.21,.039,'shaker');
      if(m!==-99){
        const pitch=root+24+m-(fury?12:0);
        note(time,pitch,owl?1.06:crystal?1.6:.87,j%2?.15:.2,voice);
        if(bar>=4||fury)note(time,pitch-12,.74,.085,crystal?'lute':'wind');
      }
      // Answer on weak beats, leaving the first statement of each theme clear.
      const intensity=song.pattern[j];
      if(bar>0&&intensity&&(fury||bar%2||m===-99)){
        const pitch=n+[0,19,24,31][intensity];
        note(time+.22,pitch,.61,.023*intensity*(m===-99?1.5:1),song.timbre);
      }
      if((bar>=2&&j%4===3)||fury&&j%2===0)note(time+.23,n+12+(j%3?7:0),.66,.081,surf?'bell':'wood');
    }
  }
  for(let i=0;i<data.length;i++){
    const echo=(n,g)=>i>n?g*data[i-n]:0;
    data[i]=Math.tanh(1.23*data[i]+echo(2681,.16)+echo(4159,.12)+echo(Math.round(rate*beat*.75),.12))*
      Math.min(1,i/480,(data.length-i)/(rate*.22));
  }
  return data;
}
