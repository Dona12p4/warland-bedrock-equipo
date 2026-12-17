// Escenario: el cuaderno real de Experiencias (solo lectura; compilado en experiencias/addon/BP/scripts).
// No ejecuta main.js (arrastra caña, ambiente y pausa): instala solo la interfaz del cuaderno.
import {rutaExterna} from '../rutas.mjs';

const anotar = (ctx) => (e) => ctx.sim.registrar('error', {mensaje: `exp_journal: ${e && e.message ? e.message : String(e)}`});

export default {
  nombre: 'exp_journal',
  descripcion: 'Cuaderno de pesca de Experiencias (código real, 3 páginas)',
  interfaces: ['exp/journal'],
  jugador: {id: 'sim-1', name: 'Jugador'},
  addon: {scripts: rutaExterna('experiencias/addon/BP/scripts'), rp: rutaExterna('experiencias/addon/RP')},
  async arranque(ctx) {
    // register() va en arranque (necesita ticks para sus scriptevents).
    const {installJournalUI} = await ctx.importar('bedrock/JournalSession.js');
    const {warlandUI} = await ctx.importar('sdk/bedrock.js');
    installJournalUI(warlandUI('exp'));
  },
  async abrir(ctx) {
    const {openJournal} = await ctx.importar('bedrock/JournalUI.js');
    // Sin await: la promesa solo termina al cerrar la sesión.
    openJournal(ctx.jugador, () => true).catch(anotar(ctx));
  },
};
