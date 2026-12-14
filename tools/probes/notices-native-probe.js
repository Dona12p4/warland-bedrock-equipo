// Disposable BDS only, WARLAND_NOTICES_PROBE=1 with --menu-probe.
import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {notifyPlayer,notifyEvent} from './components/warland_bp/chat-notice.js';
import {routeNotice} from './components/warland_dark_bp/route-notice.js';
import {eventNotice} from './components/warland_venue_bp/bedrock/EventNotice.js';

const wait=t=>new Promise(r=>system.runTimeout(r,t));
const players=[], checks=[];
function check(name, value){checks.push({name,passed:!!value});}
function observe(p) {
    // Count only calls that made it through the real native player methods.
    const messages=[],notes=[];
    return {messages,notes,
        sendMessage(text){p.sendMessage(text); messages.push(text);},
        playSound(id,options){p.playSound(id,options); notes.push({id,...options});}
    };
}
system.runTimeout(async()=>{
    const d=world.getDimension('overworld');
    try{
        d.runCommand('tickingarea add circle 10000 151 10000 2 wl_notices true');
        await wait(32);
        d.runCommand('fill 9997 150 9997 10003 150 10003 stone');
        d.runCommand('fill 9997 151 9997 10003 155 10003 air');
        for(const [i,name] of ['Aviso Uno','Aviso Dos'].entries()){
            const p=spawnSimulatedPlayer({dimension:d,x:9999.5+i*2,y:151,z:10000.5},name,GameMode.Survival);
            players.push(p);
            p.setDynamicProperty('warland:first_journey_v1','complete');
            p.setDynamicProperty('warland:lobby_arrived_v1',true);
        }
        await wait(25);
        const [a,b]=players.map(observe);
        check('Umbral wired',routeNotice===notifyPlayer);
        check('Venue wired',eventNotice===notifyEvent);
        notifyPlayer(a,'Sigue la luz');
        check('gold sender and white cue',a.messages.length===1&&a.messages[0]==='§6[Dios]§f: Sigue la luz');
        check('one native note',a.notes.length===1&&a.notes[0].id==='note.pling'&&a.notes[0].pitch===1&&a.notes[0].volume===.7);
        check('no dispatch to neighbor',!b.messages.length&&!b.notes.length);
        routeNotice(a,'Libera un hueco para la brújula.');
        check('both messages, one note',a.messages.length===2&&a.messages[1]==='§6[Dios]§f: Libera un hueco para la brújula.'&&a.notes.length===1);
        routeNotice(b,'Consulta la brújula.');
        check('independent recipient',b.messages[0]==='§6[Dios]§f: Consulta la brújula.'&&b.notes.length===1);
        await wait(21);
        notifyPlayer(a,'§aMisión completada.');
        check('later notification',a.messages[2]==='§6[Dios]§f: Misión completada.'&&a.notes.length===2);
        eventNotice('La grieta se ha cerrado.');
        check('announcement with both players present',players.every(p=>p.isValid));
        console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks,clientAudioVerified:false}));
    }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
    finally{
        for(const p of players)try{if(p.isValid)p.disconnect()}catch{}
        try{d.runCommand('tickingarea remove wl_notices')}catch{}
    }
},35);
