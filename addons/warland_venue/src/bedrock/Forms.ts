import {system,type Player} from "@minecraft/server";
import {FormCancelationReason,type FormResponse} from "@minecraft/server-ui";
import {requireVenueOperator} from "./Permissions.js";
import {MSG} from "../config/Messages.js";
const pending=new Set<string>();
export async function showForm<T extends FormResponse>(player:Player,form:{show(p:Player):Promise<T>}):Promise<T|undefined>{
  if(pending.has(player.id)){player.sendMessage(MSG.formPending);return;}
  pending.add(player.id);
  try{
    for(let attempt=0;attempt<8;attempt++){
      requireVenueOperator(player);
      const result=await form.show(player);
      if(result.cancelationReason!==FormCancelationReason.UserBusy)return result;
      if(attempt===0)player.sendMessage(MSG.formBusy);
      if(attempt<7)await new Promise<void>(resolve=>system.runTimeout(resolve,5));
    }
    if(player.isValid)player.sendMessage(MSG.formUnavailable);
  }finally{pending.delete(player.id);}
}
