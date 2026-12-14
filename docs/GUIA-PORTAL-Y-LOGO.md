# Guia, Coloso y llegada 0.8.15

Estado: instalado 0.8.15 con respaldo y Minecraft cerrado. Conserva las dos variantes de audio y todo el progreso de 0.8.14. DB sin abrir, sin control del cliente y sin tocar el servidor. No reinstalar ni reiniciar jugadores.

## Cambios pedidos

- Se retira la bolita de guia. La iluminacion real usa light_block_8 a light_block_15, con onda cada 100 ticks (5 s) sobre el camino y las plataformas originales del parkour. No anade plataformas, no reemplaza agua ni solidifica huecos; elimina sus luces anteriores al cambiar de tramo y al reiniciar.
- El recorrido final salta entre plataformas existentes en x264/260/257/255/252/250, z-783. El salto mayor tiene 4 bloques entre centros (3 bloques de hueco); se comprobaron apoyos y volumen del arco, sin afirmar ejecucion humana en movil.
- El Coloso mira al norte (yaw180); se ilumina su espalda con tres luces locales, sin iluminar todo el mapa. La niebla conserva el tono neutro oscuro y deja legible el encuentro a distancia. La camara del puente y de Ver el Coloso mira por detras, centrada en cabeza, capa y mano. Se conservan modelo y gestos aprobados.
- Contacto de portal por tick, sin permanencia. Detecta tambien un cruce entre dos muestras; no confunde un teletransporte lejano con un cruce. El lobby se precarga mientras se explora tras el encuentro. Si esta cargado, TP y animacion arrancan en el mismo contacto. No exige un regreso guardado para ir al lobby.
- Una recuperacion diferida de playerSpawn no cancela una llegada que ya esta activa. Al cancelar o terminar se restauran los controles propios; no se reinician inventarios, camas ni primera entrada.
- Las pruebas administrativas Reverse/Drama funcionan lejos del lobby: trasladan al punto seguro e inician la variante elegida, sin marcar la primera entrada completada. Se conservan los bloqueos de muerte/otra cinematica y los permisos administrativos.
- Drama: negro con logo durante 124 ticks (6,2 s; cinco segundos mas), misma bajada de 11,1 s. Impacto global a14,2 s, fin17,3 s. Se oculta el jugador15,6 s. El recorte musical comienza5 s antes para conservar la sincronizacion del clímax.
- Ambiente de El Pasado: musica0,8 y viento0,6. Mezclas de llegada aumentadas con limitador; los originales Mixkit siguen privados, no se publican pistas independientes.
- Ambas apariciones del emblema usan un PNG RGBA de letras cubicas, en lugar de labels. Negro a pantalla completa y proporcion del emblema conservada.

## Arte y fuentes

PNG: `packs/resource_packs/WARLAND_UmbralLoading_RP/textures/ui/warland/arrival-beta-emblem.png`.
Creado con la herramienta integrada image_gen, transparencia real. Prompt final: "Create a finished transparent PNG game title emblem. Exact lettering: WARLAND 3 on the top line, BETA on a smaller centered second line. This is for a Minecraft Bedrock cinematic black screen. Strong chunky Minecraft-style square voxel lettering, deliberately pixelated low resolution stone textures and angular stair-step silhouettes, subtle block depth extrusion. Bright pale stone front faces with restrained golden edge accents, dark charcoal extrusion. Extremely legible at 360px display width and high contrast on black. All caps, wide horizontal composition, 3:1 visible artwork aspect ratio. No additional icons, no background, no scene, no realistic stone microdetail, no serif type, no thin outlines, no glow clouds, no decorative long rules. This must look like crafted Minecraft title artwork, not ordinary UI text. Entire emblem visible with small padding, alpha transparency outside the letters."

## Verificacion

Pruebas unitarias, recorrido sobre export cerrado y BDS desechable. No constituyen observacion del cliente ni medicion Android. Instalacion cerrada verificada: 1.366 archivos exactos en mundo y Shared; todos los archivos ajenos a packs/referencias identicos al respaldo. Informes en outputs/past-guide-0815 del proyecto principal. 90 pruebas y sondas nativas finales aprobadas.

La desaparicion incorpora 1.200 particulas de 9–11 s, conservadas despues del regreso del control; ver COLOSO-RASTRO-TP.md.
