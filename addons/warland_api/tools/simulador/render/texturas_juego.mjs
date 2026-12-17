// Texturas vanilla del perfil 'juego' (hierba del suelo y brillo de encantamiento). Material de Mojang: solo se leen en
// memoria desde el cliente instalado; nunca se escriben a disco, a fixtures ni a informes.
import {localizarCliente, leerTexturaVanilla} from './cliente_vanilla.mjs';
import {decodificarImagen} from '../packs/imagen.mjs';

const SUELO = 'textures/blocks/grass_top';
const GLINT = 'textures/misc/enchanted_item_glint';

function leer(cliente, ruta, aviso, avisos) {
  if (!cliente || cliente.disponible !== true) {
    avisos.push(`sin cliente vanilla: ${aviso}`);
    return null;
  }
  try {
    const t = leerTexturaVanilla(cliente, ruta);
    if (!t) {
      avisos.push(`cliente vanilla sin ${ruta}: ${aviso}`);
      return null;
    }
    return decodificarImagen(t.bytes, `${ruta}.png`);
  } catch (e) {
    avisos.push(`cliente vanilla: ${ruta} ilegible (${e.message}): ${aviso}`);
    return null;
  }
}

/**
 * Lee `grass_top` y el brillo de encantamiento en memoria: `{suelo, glint, avisos}` con `Textura = {ancho, alto, rgba}`
 * o `null` si falta (sin cliente o sin la textura), con su aviso.
 */
export function cargarTexturasJuego({cliente = localizarCliente()} = {}) {
  const avisos = [];
  const suelo = leer(cliente, SUELO, 'suelo de color plano', avisos);
  const glint = leer(cliente, GLINT, 'brillo de encantamiento de rayas sintéticas', avisos);
  return {suelo, glint, avisos};
}
