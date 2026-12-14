import {atRetirementHealth} from './ColossusHealth.js';
/** One optional summary per trial. No player identities, histories or world scans. */
export class ColossusAudit {
  private partyStats={maximo:0,cambiosEscala:0,muestras:[0,0,0,0,0],focos:0,cercanos:0,cambiosFoco:0};
  private lastScale?:number;
  party(count:number,scale:number){
    const stats=this.partyStats,bucket=Math.min(count,4);
    stats.maximo=Math.max(count,stats.maximo);
    stats.muestras[bucket]=stats.muestras[bucket]!+1;
    if(this.lastScale!==undefined&&this.lastScale!==scale)stats.cambiosEscala++;
    this.lastScale=scale;
  }
  decision(near:boolean,switched:boolean){
    this.partyStats.focos++;
    if(near)this.partyStats.cercanos++;
    if(switched)this.partyStats.cambiosFoco++;
  }
  private previous?:string;
  private casts:Record<string,number>=Object.create(null);
  private hitsByMove:Record<string,number>=Object.create(null);
  private lastAccepted?:{before:number;requested:number;after:number};
  private contacts=0;
  private accepted=0;
  private redLost=0;
  private hits=0;
  private nearEnd=0;
  private lastHit?:{before:number;requested:number;after?:number};
  private half?:number;
  private exit?:{reason:string;tick:number;hp:number};
  constructor(private start:number){}
  sample(tick:number,hp:number,max:number,expired:boolean){
    if(this.half===undefined&&hp<=max/2)this.half=tick-this.start;
    if(atRetirementHealth(hp)||expired)this.exit??={reason:atRetirementHealth(hp)?'hp':'reloj',tick:tick-this.start,hp};
  }
  action(name?:string){
    if(name&&this.previous!==name)this.casts[name]=(this.casts[name]??0)+1;
    this.previous=name;
  }
  incoming(before:number,requested:number){
    if(before<=5)this.nearEnd++;
    this.lastHit={before,requested};
  }
  acceptedHit(after:number){
    this.hits++;
    if(this.lastHit){
      this.lastHit.after=after;
      this.lastAccepted={...this.lastHit,after};
    }
  }
  contact(accepted:boolean,redLost:number){
    this.contacts++;
    if(accepted){
      this.accepted++;
      const move=this.previous??'fueraDeAnimacion';
      this.hitsByMove[move]=(this.hitsByMove[move]??0)+1;
    }
    this.redLost+=Math.max(0,redLost);
  }
  private frenzyLog:{tick:number;event:string;value?:number}[]=[];
  private focusContacts=[0,0];
  private incidental=[0,0];
  frenzyEvent(tick:number,event:string,value?:number){
    if(this.frenzyLog.length>=32)this.frenzyLog.shift();
    this.frenzyLog.push({tick:tick-this.start,event,value});
  }
  frenzyContact(action:1|2,primary:boolean){
    const values=primary?this.focusContacts:this.incidental;
    values[action-1]=values[action-1]!+1;
  }
  report(natural:boolean){
    return {grupo:this.partyStats,frenesi:this.frenzyLog.length?{eventos:this.frenzyLog,presa:this.focusContacts,otros:this.incidental}:undefined,
      fin:natural?this.exit?.reason??'retirada':'interrupción',mitadTick:this.half,
      finTick:this.exit?.tick,hpFinal:this.exit?.hp,ultimoIntento:this.lastHit,ultimoGolpe:this.lastAccepted,golpesRecibidos:this.hits,
      intentosCon5HP:this.nearEnd,acciones:this.casts,contactosAceptadosPorAnimacion:this.hitsByMove,contactos:this.contacts,aceptados:this.accepted,
      hpRojosPerdidos:Math.round(this.redLost*100)/100};
  }
}
