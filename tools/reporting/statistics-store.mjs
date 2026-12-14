import {mkdirSync,writeFileSync,renameSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
export class StatisticsStore {
  constructor(root,onSnapshot=()=>{}) { this.folder=join(root,'data');mkdirSync(this.folder,{recursive:true});this.pending=null;this.economy=null;this.onSnapshot=onSnapshot; }
  accept(line) {
    // Aceptar exclusivamente mensajes del motor Scripting, nunca chat o salida /say.
    const match=line.replace(/^\x00+/, '').match(/^\[\d{4}-\d\d-\d\d [\d:]+ WARN\] \[Scripting\] \[WARLAND_(EXPORT|AUDIT|ECONOMY)\] (\{.*\})\s*$/);
    if(!match)return false;
    let event;try{event=JSON.parse(match[2]);}catch{return false;}
    if(match[1]==='AUDIT'){appendFileSync(join(this.folder,'audit.jsonl'),JSON.stringify(event)+'\n');return true;}
    if(event.schema!==1)return false;
    if(match[1]==='ECONOMY'){
      if(event.kind==='begin'&&Number.isFinite(event.at)&&event.season&&event.prices)this.economy={...event,accounts:{},transactions:{}};
      else if(event.kind==='account'&&this.economy&&event.account&&/^[A-Za-z0-9_-]{1,64}$/.test(event.account.id))this.economy.accounts[event.account.id]=event.account;
      else if(event.kind==='transaction'&&this.economy&&event.transaction&&/^[A-Za-z0-9_-]{1,80}$/.test(event.transaction.id))this.economy.transactions[event.transaction.id]=event.transaction;
      else if(event.kind==='end'&&this.economy&&Object.keys(this.economy.accounts).length===event.accounts&&Object.keys(this.economy.transactions).length===event.transactions){
        const snapshot={...this.economy};delete snapshot.kind;this.economy=null;
        const temp=join(this.folder,'economy.tmp.json');writeFileSync(temp,JSON.stringify(snapshot,null,2));renameSync(temp,join(this.folder,'economy.json'));
      }
      return true;
    }
    if(event.kind==='meta'&&Array.isArray(event.teams)&&Number.isFinite(event.activatedAt))this.pending={...event,players:{}};
    else if(event.kind==='player'&&this.pending&&event.player&&/^\d+$/.test(event.player.id))this.pending.players[event.player.id]=event.player;
    else if(event.kind==='end'&&this.pending&&Object.keys(this.pending.players).length===event.count){
      const snapshot={...this.pending,at:event.at};delete snapshot.kind;this.pending=null;
      const temp=join(this.folder,'statistics.tmp.json');writeFileSync(temp,JSON.stringify(snapshot,null,2));renameSync(temp,join(this.folder,'statistics.json'));
      this.onSnapshot(snapshot);return true;
    }
    return true;
  }
}
