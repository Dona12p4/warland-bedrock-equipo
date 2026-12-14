import {readHits,analyze} from './combat-aggregate.mjs';
import {safeText} from '../security-report.mjs';
const ctx=['Versión','Dimensión','Modo de juego'];
const sample=['Combates','Jugadores','Impactos'];
const letter=n=>n<=26?String.fromCharCode(64+n):'A'+String.fromCharCode(38+n);
const hp='0.00',pct='0.0%';
const labels=['Daño total (PV)','PV por golpe','Máximo (PV)'];
export async function addCombat({wb,file,base,table,gap}){
    const events=await readHits(file),r=analyze(events);
    function section(title,tab,names,rows,widths,formats,summary,hint,formulas={}){
        const s=wb.worksheets.add(tab);
        const col=letter(names.length);
        base(s,title,col);
        s.getRange('A2:F2').merge();
        for(const r of ['4','5']){
            const bar=s.getRange('A'+r+':G'+r);bar.merge();bar.format.wrapText=true;bar.format.rowHeight=28;
        }
        s.getRange('A6:'+col+'6').format.rowHeight=45;
        s.getRange('A4').values=[[summary]];
        s.getRange('A5').values=[[hint]];
        s.getRange('A4:A5').format.font={name:'Arial',size:10,color:'#344862'};
        s.getRange('A6:'+col+'6').values=[names];
        for(const [key,width] of Object.entries(widths))s.getRange(key+':'+key).format.columnWidth=width;
        if(rows.some(row=>row.length!==names.length))throw new Error('Número de columnas incorrecto en '+tab);
        const values=rows.map(row=>row.map(value=>safeText(value??null)));
        table(s,values,col,'Warland'+tab,'Sin datos para esta vista. Se actualiza con los golpes confirmados al activar el registro de combate.');
        if(!rows.length){s.getRange('A7:G7').merge();s.getRange('A7:G7').format.rowHeight=26;return;}
        const end=rows.length+6;
        for(const [key,format] of Object.entries(formats))s.getRange(key+'7:'+key+end).setNumberFormat(format);
        for(const [key,[num,den]] of Object.entries(formulas)){
            s.getRange(key+'7:'+key+end).formulas=rows.map((_,j)=>['=IFERROR('+num+(j+7)+'/'+den+(j+7)+',"n.a.")']);
        }
        if(tab!=='Impactos'){
            const marker=tab==='Comparar'?'J':col;
            const range=s.getRange(marker+'7:'+marker+end);
            range.conditionalFormats.add('containsText',{text:'Pocos datos',format:{fill:'#FFF0CC',font:{color:'#65420F'}}});
            if(tab==='Comparar'){
                s.getRange('I7:I'+end).formulas=rows.map((_,j)=>['=IFERROR(G'+(j+7)+'/H'+(j+7)+'-1,"n.a.")']);
                range.conditionalFormats.add('containsText',{text:'Revisar',format:{fill:'#FFD9CB',font:{color:'#6E2111'}}});
            }
            for(const [k,v] of Object.entries(widths))if(v>=32)s.getRange(k+'7:'+k+end).format.wrapText=true;
            for(let j=0;j<rows.length;j++){
                const lines=Math.max(...Object.entries(widths).filter(([,w])=>w>=32).map(([k,w])=>Math.ceil(String(rows[j][k.charCodeAt(0)-65]??'').length/(w*.75))));
                if(lines>1)s.getRange('A'+(7+j)+':'+col+(7+j)).format.rowHeight=Math.min(400,16*lines+8);
            }
        }
    }
    const note=gap?'Aviso de cobertura incompleta. Actualiza el informe con más frecuencia.':'Compara la misma versión, modo y dimensión. Menos de 10 combates se marca como muestra pequeña.';
    section('WARLAND · Diferencias de daño','Comparar',
        ['Categoría','Elemento','Rival','Referencia','Combates','Combates de referencia','PV por golpe','PV de referencia','Diferencia','Lectura',...ctx,'Equipo contrario','Ataque','Carga','Golpe','Efectos del atacante','Efectos defensivos'],
        r.pairs,{A:18,B:46,C:30,D:40,E:15,F:19,I:16,J:25,K:15,L:24,M:30,N:48,R:34,S:34},{G:hp,H:hp,I:'0.0%;-0.0%;0.0%'},
        'Compara ataques similares. Las armaduras se miden frente al mismo ataque sin armadura. Una diferencia negativa indica menos daño.',
        'Con 10 combates por grupo se señalan diferencias de al menos 25 % en armas y criaturas. Revisa la muestra antes de modificar el juego.');
    if(!r.pairs.length)wb.worksheets.getItem('Comparar').getRange('A7').values=[['Faltan combates comparables con otro equipo o criatura en las mismas condiciones.']];
    section('WARLAND · Rendimiento de armas','Armas',
        [...ctx,'Combate','Arma y encantamientos','Objetivo','Armadura del objetivo','Ataque','Efectos del atacante','Efectos defensivos',...sample,...labels,'Bajas','Golpes por baja','Segundos hasta la baja','Bajas con un arma','Bajas de un golpe con vida llena','Críticos','Carga alta','PV perdidos por golpe','Mediciones de vida','Muestra'],
        r.weapons,{A:16,B:23,C:30,E:42,F:28,G:55,H:21,I:34,J:34,U:25,Z:20},{N:hp,O:hp,P:hp,R:hp,S:hp,V:pct,W:pct,X:hp},note,
        'Golpes y tiempo por baja solo con un arma en el duelo. Se excluyen los barridos. Los porcentajes usan golpes con carga conocida.',{O:['N','M']});
    section('WARLAND · Daño recibido por equipo','Armaduras',
        [...ctx,'Piezas y encantamientos','Combate','Atacante','Arma o fuente','Ataque','Efectos defensivos','Efectos del atacante',...sample,...labels,'Vida perdida por impacto (%)','Muertes','PV perdidos por golpe','Mediciones de vida','Muestra'],
        r.armor,{A:16,B:23,C:30,D:58,F:29,G:40,H:23,I:34,J:34,U:20},{N:hp,O:hp,P:hp,Q:pct,S:hp},note,
        'Compara conjuntos frente al mismo ataque. Se mide daño recibido tras las defensas. Los golpes anulados no cuentan.',{O:['N','M']});
    section('WARLAND · Peligro y resistencia de las criaturas','Criaturas',
        [...ctx,'Criatura','Combates','Jugadores','Golpes dados','PV infligidos','PV por golpe','Máximo (PV)','Jugadores abatidos','Golpes recibidos','PV recibidos','Criaturas abatidas','Segundos hasta la baja','Victorias de la criatura','Duelos con baja','PV perdidos por golpe','Mediciones de vida','Muestra'],
        r.creatures,{A:16,B:23,C:30,D:38,T:20},{H:hp,I:hp,J:hp,M:hp,O:hp,P:pct,R:hp},note,
        'Un duelo agrupa a un jugador y una criatura hasta una muerte o 15 s sin daño. Victorias solo entre duelos con una baja confirmada.',{I:['H','G'],P:['K','Q']});
    section('WARLAND · Detalle de impactos','Impactos',
        ['Fecha Colombia','Duelo',...ctx,'Día','Combate','Atacante','Objetivo','Arma o fuente','Armadura','Ataque','Daño (PV)','PV antes','PV después','Vida máxima','Baja','Crítico','Carga','Distancia (bloques)','Proyectil','Efectos del atacante','Efectos del objetivo','Escudo equipado','Segundos en duelo','ID atacante','ID defensor','PV perdidos'],
        r.details,{A:25,B:12,C:15,D:24,E:30,F:10,H:29,I:29,J:37,K:62,U:25,V:34,W:34},{A:'dd/mm/yyyy hh:mm:ss',M:hp,N:hp,O:hp,P:hp,S:pct,T:hp,Y:hp,AB:hp},
        'Últimos '+r.details.length+' impactos de '+events.length+' registrados. El historial exportado se conserva en el archivo de auditoría.',
        'Dos PV equivalen a un corazón. Las celdas vacías indican un dato no disponible. La distancia corresponde al momento del impacto.');
    return events.length;
}
