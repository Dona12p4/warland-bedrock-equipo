import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';
import {readSecurityEvents,securityRow,safeText} from '../security-report.mjs';
import assert from 'node:assert/strict';

import {addCombat} from './combat-tables.mjs';
const root=process.env.WARLAND_REPORT_ROOT ? path.resolve(process.env.WARLAND_REPORT_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const data=JSON.parse(await fs.readFile(path.join(root,'data','statistics.json'),'utf8'));
const outputDir=path.join(root,'outputs','warland');
await fs.mkdir(outputDir,{recursive:true});
const wb=Workbook.create();
const totals=wb.worksheets.add('Jugadores');
const days=wb.worksheets.add('Registro diario');
const incidents=wb.worksheets.add('Seguridad');
const economySheet=wb.worksheets.add('Economía');
const transactionsSheet=wb.worksheets.add('Movimientos');
let economy=null;
try{economy=JSON.parse(await fs.readFile(path.join(root,'data','economy.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
const security=await readSecurityEvents(path.join(root,'data','audit.jsonl'));
const incidentRows=security.map(securityRow);
if(incidentRows.length>1048570)throw new Error('La bitácora supera la capacidad de una hoja Excel; los registros completos siguen en data/audit.jsonl.');
const text=safeText;
const players=Object.values(data.players).sort((a,b)=>b.playMs-a.playMs);
const localDate=ms=>new Date(ms-5*3600000);
const team=p=>data.teams.find(t=>t.members.includes(p.id))?.name??'Sin equipo';
const dateKey=ms=>localDate(ms).toISOString().slice(0,10);
const headers=['Jugador','Equipo','Warcoins','Horas conectado','Horas survival','Muertes','Bajas de jugadores','Mobs eliminados','Bloques rotos','Bloques colocados','Entradas','Última conexión'];
const dailyHeaders=['Fecha Colombia','Jugador','Horas conectado','Horas survival','Warcoins ganados','Muertes','Bajas de jugadores','Mobs eliminados','Bloques rotos','Bloques colocados','Entradas'];
function base(s,title,lastCol) {
  s.showGridLines=false;s.tabColor='#263B52';
  s.getRange(`A1:${lastCol}12`).format.font={name:'Arial',size:10,color:'#202B36'};
  s.getRange('A2').values=[[title]];s.getRange('A2').format.font={name:'Arial',size:15,bold:true,color:'#263B52'};
  s.getRange(`A3:${lastCol}3`).format.borders={bottom:{style:'thin',color:'#AFA263'}};
  s.getRange(`A1:${lastCol}1`).format.rowHeight=10;
  s.getRange(`A6:${lastCol}6`).format={fill:'#263B52',font:{name:'Arial',size:10,bold:true,color:'#FFFFFF'},wrapText:true,horizontalAlignment:'center',verticalAlignment:'center',rowHeight:34};
  s.getRange(`A:${lastCol}`).format.columnWidth=19;
  s.getRange('A:A').format.columnWidth=24;
  s.freezePanes.freezeRows(6);
}
base(totals,'WARLAND · Estadísticas de jugadores','L');base(days,'WARLAND · Registro diario','K');
base(incidents,'WARLAND · Bitácora de seguridad','Q');
incidents.getRange('A4').values=[['Hora de Colombia. Registra hechos e intentos; no determina culpabilidad ni aplica sanciones.']];
incidents.getRange('A6:Q6').values=[['Fecha y hora','Gamertag confirmado','Nombre visible','Acción','Resultado','Objeto / bloque','Dimensión','X','Y','Z','Referencia de coordenadas','Territorio','Admin','Detalle','Adyacente candidato X, Y, Z','Posibles sospechosos','Indicios (sin autoría confirmada)']];
totals.getRange('A4').values=[['Actualizado (Colombia)']];totals.getRange('B4').values=[[localDate(data.at)]];totals.getRange('B4').setNumberFormat('dd/mm/yyyy hh:mm');totals.getRange('B:B').format.columnWidth=25;
totals.getRange('D4').values=[['Activado (Colombia)']];totals.getRange('E4').values=[[localDate(data.activatedAt)]];totals.getRange('E4').setNumberFormat('dd/mm/yyyy hh:mm');totals.getRange('E:E').format.columnWidth=24;
totals.getRange('A6:L6').values=[headers];days.getRange('A6:K6').values=[dailyHeaders];
days.getRange('A4').values=[['Fuente: WARLAND Bedrock. Una fila por jugador y día; el día actual sigue en curso.']];
const rows=players.map(p=>[text(p.name),text(team(p)),p.coins,p.playMs/3600000,p.survivalMs/3600000,p.deaths,p.kills,p.mobs,p.broken,p.placed,p.joins,localDate(p.lastSeen)]);
const daily=[];
for(const p of players) {
  // Incluye días sin actividad desde la primera entrada; nunca inventa entradas anteriores.
  for(let day=new Date(dateKey(p.firstSeen)+'T00:00:00Z');day.toISOString().slice(0,10)<=dateKey(data.at);day=new Date(day.getTime()+86400000)) {
    const key=day.toISOString().slice(0,10);const d=p.days[key]??{playMs:0,survivalMs:0,earned:0,deaths:0,kills:0,mobs:0,broken:0,placed:0,joins:0};
    daily.push([day,text(p.name),d.playMs/3600000,d.survivalMs/3600000,d.earned,d.deaths,d.kills,d.mobs,d.broken,d.placed,d.joins]);
  }
}
daily.sort((a,b)=>a[0]-b[0]||String(a[1]).localeCompare(String(b[1])));
function table(s,rows,lastCol,name,empty='Aún no hay jugadores registrados.') {
  if(rows.length) {
    s.getRange(`A7:${lastCol}${6+rows.length}`).values=rows;
    s.getRange(`A7:${lastCol}${6+rows.length}`).format.font={name:'Arial',size:10};
    s.getRange(`A7:${lastCol}${6+rows.length}`).format.rowHeight=22;
    const t=s.tables.add(`A6:${lastCol}${6+rows.length}`,true,name);t.style='TableStyleMedium2';
  } else s.getRange('A7').values=[[empty]];
}
table(totals,rows,'L','WarlandJugadores');table(days,daily,'K','WarlandDiario');
table(incidents,incidentRows,'Q','WarlandSeguridad','Aún no hay incidentes registrados.');
if(rows.length){totals.getRange(`C7:K${rows.length+6}`).setNumberFormat('#,##0');totals.getRange(`D7:E${rows.length+6}`).setNumberFormat('0.000');totals.getRange(`L7:L${rows.length+6}`).setNumberFormat('dd/mm/yyyy hh:mm');}
if(daily.length){days.getRange(`A7:A${daily.length+6}`).setNumberFormat('dd/mm/yyyy');days.getRange(`C7:D${daily.length+6}`).setNumberFormat('0.000');days.getRange(`E7:K${daily.length+6}`).setNumberFormat('#,##0');}
totals.getRange('L:L').format.columnWidth=24;
days.getRange('B:B').format.columnWidth=24;
incidents.getRange('A:A').format.columnWidth=24;
incidents.getRange('B:D').format.columnWidth=23;
incidents.getRange('E:E').format.columnWidth=28;
incidents.getRange('F:G').format.columnWidth=28;
incidents.getRange('H:J').format.columnWidth=9;
incidents.getRange('K:L').format.columnWidth=28;
incidents.getRange('M:M').format.columnWidth=9;
incidents.getRange('N:N').format.columnWidth=70;
incidents.getRange('O:O').format.columnWidth=26;
incidents.getRange('P:P').format.columnWidth=28;
incidents.getRange('Q:Q').format.columnWidth=90;
incidents.getRange('A6:Q6').format.rowHeight=44;
if(incidentRows.length){incidents.getRange(`A7:A${incidentRows.length+6}`).setNumberFormat('dd/mm/yyyy hh:mm:ss');incidents.getRange(`H7:J${incidentRows.length+6}`).setNumberFormat('0');incidents.getRange(`A7:Q${incidentRows.length+6}`).format.wrapText=true;incidents.getRange(`A7:Q${incidentRows.length+6}`).format.rowHeight=72;incidents.getRange(`A7:Q${incidentRows.length+6}`).format.verticalAlignment='center';
  for(let i=0;i<security.length;i++){const n=security[i].suspects?.length??0;if(n>1)incidents.getRange(`A${i+7}:Q${i+7}`).format.rowHeight=Math.min(409,72*n);}
}
// El informe conserva los valores del servidor. El Excel no es la base de datos editable del saldo.
base(economySheet,'WARLAND 3 · Economía de jugadores','J');
base(transactionsSheet,'WARLAND 3 · Historial de transacciones','L');
economySheet.getRange('A4').values=[[economy?'Indicadores sin administradores. Warcoins (WC). Fuente: exportación del servidor Bedrock.':'Pendiente de recibir la primera exportación económica de WARLAND 3.']];
transactionsSheet.getRange('A4').values=[['Los precios son los cobrados en cada compra. Conservar más monedas no demuestra inflación.']];
transactionsSheet.getRange('A6:L6').values=[['Fecha Colombia','ID operación','Jugador','Admin','Equipo al operar','Concepto','Cambio WC','Saldo posterior','Producto','Cantidad','Precio unitario WC','Referencia']];
const accountRows=Object.values(economy?.accounts??{}).map(a=>[text(a.name),text(data.teams.find(t=>t.id===a.teamId)?.name??'Sin equipo'),a.admin?'Sí':'No',a.balance,a.openingBalance,a.generatedTime,a.generatedMissions,a.spentShop,a.maximumHealth/2,a.insurance?'Activo':'Sin seguro']);
const transactions=Object.values(economy?.transactions??{}).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
const concepts={opening:'Saldo anterior',time:'Tiempo conectado',mission:'Misión diaria',insurance_purchase:'Compra de seguro',heart_purchase:'Compra de corazón',cash_withdraw:'Retiro a Warcoins físicos',cash_deposit:'Consignación de Warcoins físicos',cash_exchange:'Separar/reunir Warcoins físicos'};
function movementLabel(t){
  if(t.kind==='heart_purchase'){
    if(t.healthPoints===1)return 'Medio corazón';
    if(t.healthPoints===2)return 'Un corazón';
  }
  return concepts[t.kind]??text(t.kind);
}
function rateLabel(prices){
  const parts=[['insurance','seguro'],['heart','corazón'],['halfHeart','medio corazón']]
    .filter(([key])=>Number.isSafeInteger(prices?.[key])&&prices[key]>=0)
    .map(([key,name])=>name+' '+prices[key]+' WC');
  return parts.length?'Precios base de '+parts.join(' · '):'Consulta las compras en Movimientos. La partida no registró las tarifas base.';
}
const transactionRows=transactions.map(t=>[localDate(t.at),text(t.id),text(t.player),t.admin?'Sí':'No',text(data.teams.find(x=>x.id===t.teamId)?.name??t.teamId??'Sin equipo'),movementLabel(t),t.delta,t.balanceAfter,text(t.product??''),t.quantity??null,t.unitPrice??null,text(t.reference??'')]);
table(transactionsSheet,transactionRows,'L','WarlandMovimientos','Aún no hay transacciones exportadas.');
if(transactionRows.length){transactionsSheet.getRange(`A7:A${transactionRows.length+6}`).setNumberFormat('dd/mm/yyyy hh:mm:ss');transactionsSheet.getRange(`G7:K${transactionRows.length+6}`).setNumberFormat('#,##0');}
transactionsSheet.getRange('A:A').format.columnWidth=24;transactionsSheet.getRange('B:F').format.columnWidth=24;transactionsSheet.getRange('L:L').format.columnWidth=64;
const teamNames=[...new Set(accountRows.filter(r=>r[2]==='No').map(r=>r[1]))];
const accountHeader=Math.max(17,8+teamNames.length),firstAccount=accountHeader+1,lastAccount=Math.max(firstAccount,accountHeader+accountRows.length);
economySheet.getRange('A6:J6').clear({applyTo:'formats'});
for(const range of ['A6:B6','D6:E6',`A${accountHeader}:J${accountHeader}`])economySheet.getRange(range).format={fill:'#263B52',font:{name:'Arial',size:10,color:'#FFFFFF',bold:true},wrapText:true,rowHeight:34,horizontalAlignment:'center',verticalAlignment:'center'};
economySheet.getRange('A6:B6').values=[['Indicador','Warcoins']];economySheet.getRange('D6:E6').values=[['Equipo','Saldo WC']];
economySheet.getRange('A7:A12').values=[['Saldo en cuentas'],['Saldo anterior a WARLAND 3'],['Generados por tiempo'],['Generados por misiones'],['Gastados en tienda'],['Jugadores sin admins']];
economySheet.getRange(`A${accountHeader}:J${accountHeader}`).values=[['Jugador','Equipo actual','Admin','Saldo WC','Saldo anterior WC','Por tiempo WC','Por misiones WC','Gasto tienda WC','Corazones máximos','Seguro']];
if(accountRows.length){economySheet.getRange(`A${firstAccount}:J${lastAccount}`).values=accountRows;economySheet.tables.add(`A${accountHeader}:J${lastAccount}`,true,'WarlandCuentas').style='TableStyleMedium2';}
else economySheet.getRange(`A${firstAccount}`).values=[['Aún no hay cuentas exportadas.']];
if(economy){
  economySheet.getRange('B7:B11').formulas=['D','E','F','G','H'].map(c=>[`=SUMIFS(${c}${firstAccount}:${c}${lastAccount},C${firstAccount}:C${lastAccount},"No")`]);
  economySheet.getRange('B12').formulas=[[`=COUNTIFS(C${firstAccount}:C${lastAccount},"No")`]];
  for(let i=0;i<teamNames.length;i++){const row=i+7;economySheet.getRange(`D${row}`).values=[[teamNames[i]]];economySheet.getRange(`E${row}`).formulas=[[`=SUMIFS(D${firstAccount}:D${lastAccount},B${firstAccount}:B${lastAccount},D${row},C${firstAccount}:C${lastAccount},"No")`]];}
  economySheet.getRange('A14:J14').merge();
  economySheet.getRange('A14').values=[[rateLabel(economy.prices)]];
}else economySheet.getRange('B7:B12').values=[['Pendiente']];
economySheet.getRange('A:A').format.columnWidth=31;economySheet.getRange('B:B').format.columnWidth=23;economySheet.getRange('C:C').format.columnWidth=9;economySheet.getRange('D:J').format.columnWidth=20;
economySheet.getRange('B7:B12').setNumberFormat('#,##0');economySheet.getRange(`D${firstAccount}:H${lastAccount}`).setNumberFormat('#,##0');economySheet.getRange(`I${firstAccount}:I${lastAccount}`).setNumberFormat('0.0');
economySheet.freezePanes.freezeRows(accountHeader);
const impactCount=await addCombat({wb,file:path.join(root,'data','audit.jsonl'),base,table,gap:data.possibleGap});
if(data.localWorld){
  totals.getRange('A2:F2').merge();
  totals.getRange('A5:G5').merge();
  totals.getRange('A5').values=[[data.possibleGap?'Puede faltar parte del historial. Actualiza el Excel más a menudo.':impactCount+' impactos registrados. Consulta Comparar, Armas, Armaduras y Criaturas para evaluar el equilibrio.']];
  totals.getRange('A5:G5').format.font={name:'Arial',size:10,color:'#365978',bold:true};
  totals.getRange('A5:G5').format.rowHeight=24;
  totals.getRange('A2').values=[[data.localWorld+' · Estadísticas de jugadores']];
  days.getRange('A4').values=[['Hora de Colombia. Una fila por jugador y día. El día actual sigue en curso.']];
  economySheet.getRange('A4').values=[['Cuentas del mundo local. Los indicadores excluyen las cuentas de administración.']];
  if(!economy) economySheet.getRange('A14').values=[['El saldo procede de la partida guardada. La hoja no modifica el juego.']];
}
wb.recalculate();
if(process.argv.includes('--verify')) {
  if(economy){
    const eligible=Object.values(economy.accounts).filter(a=>!a.admin);
    const expected=['balance','openingBalance','generatedTime','generatedMissions','spentShop'].map(key=>eligible.reduce((sum,a)=>sum+a[key],0));expected.push(eligible.length);
    assert.deepEqual(economySheet.getRange('B7:B12').values.map(r=>r[0]),expected,'Indicadores económicos sin admins');
    for(let i=0;i<accountRows.length;i++){
      const cell=economySheet.getRange(`D${firstAccount+i}`),old=cell.values[0][0];cell.values=[[old+1]];
      assert.equal(economySheet.getRange('B7').values[0][0],expected[0]+(accountRows[i][2]==='No'?1:0),'Recalcular saldo por categoría');cell.values=[[old]];
    }
    wb.recalculate();
  }
  console.log((await wb.inspect({kind:'table',range:'Jugadores!A6:L10',include:'values',tableMaxRows:5,tableMaxCols:12,maxChars:2500})).ndjson);
  console.log((await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#NUM!|#SPILL!',options:{useRegex:true,maxResults:20},maxChars:1000})).ndjson);
  for(const s of [totals,days]) {
    const preview=await wb.render({sheetName:s.name,range:`A1:${s===totals?'L':'K'}${Math.min(14,Math.max(8,6+(s===totals?rows.length:daily.length)))}`,scale:1,format:'png'});
    await fs.writeFile(path.join(root,'.runtime',s===totals?'report-players.png':'report-daily.png'),new Uint8Array(await preview.arrayBuffer()));
  }
  console.log((await wb.inspect({kind:'table',range:'Seguridad!A6:Q10',include:'values',tableMaxRows:5,tableMaxCols:17,maxChars:4500})).ndjson);
  for(const [name,range] of [['security','A1:K'],['security-detail','L6:O'],['security-suspects','P6:Q']]) {
    const preview=await wb.render({sheetName:incidents.name,range:`${range}${Math.min(12,Math.max(8,6+incidentRows.length))}`,scale:1,format:'png'});
    await fs.writeFile(path.join(root,'.runtime',`report-${name}.png`),new Uint8Array(await preview.arrayBuffer()));
  }
  for(const [s,name,range] of [[economySheet,'economy',`A1:J${Math.min(lastAccount,accountHeader+5)}`],[transactionsSheet,'transactions',`A1:L${Math.min(12,Math.max(8,6+transactionRows.length))}`]]){
    console.log((await wb.inspect({kind:'table',range:s.name+'!'+range,include:'values,formulas',tableMaxRows:20,tableMaxCols:10,maxChars:3500})).ndjson);
    const preview=await wb.render({sheetName:s.name,range,scale:1,format:'png'});await fs.writeFile(path.join(root,'.runtime',`report-${name}.png`),new Uint8Array(await preview.arrayBuffer()));
  }
}
const xlsx=await SpreadsheetFile.exportXlsx(wb);
const tmp=path.join(outputDir,'WARLAND-estadisticas.new.xlsx');
await xlsx.save(tmp);
try { await fs.rename(tmp,path.join(outputDir,'WARLAND-estadisticas.xlsx')); }
catch(e) { throw new Error('Cierra el Excel para actualizarlo. Los datos siguen guardados en data/statistics.json. '+e.message); }
console.log(`Excel actualizado: ${players.length} jugadores, ${daily.length} registros diarios, ${incidentRows.length} incidentes, ${impactCount} impactos.`);
