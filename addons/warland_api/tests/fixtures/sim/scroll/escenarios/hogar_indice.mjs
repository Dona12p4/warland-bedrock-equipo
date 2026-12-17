// Índice del Hogar (RP de prueba de Experiencias, sin el BP del addon real) con 12 filas «Fila n».
import {escenarioScroll} from './_comun.mjs';

export default escenarioScroll({
  nombre: 'hogar_indice', descripcion: 'Prueba: índice del Hogar con scroll vanilla', addonId: 'exp', interfaces: ['hogar'],
  titulo: 'Hogar de prueba', cuerpo: (e) => `pulsado: ${e.pulsado}`, cerrar: false, icono: 'textures/ui/warland_experiencias/hogar/icono_fila',
});
