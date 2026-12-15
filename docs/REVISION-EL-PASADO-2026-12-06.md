# Revisión solicitada de El Pasado — 06/12/2026

Observaciones dictadas por el usuario al probar WARLAND 3 BETA. Se registran como pendientes hasta contar con evidencia de cada corrección; las pruebas del servidor no sustituyen la imagen renderizada en Minecraft.

- Retirar el cuadro transparente de título que aparece al comenzar la cinemática.
- Quitar «Misiones» de la derecha del HUD; conservar las misiones en el menú.
- Mostrar el indicador del combate tipo Java únicamente después de golpear, nunca permanentemente ni al cambiar de objeto.
- Corregir el Coloso inmóvil. El usuario confirma que la actualización anterior aún no muestra movimiento.
- Sustituir «Ver Coloso · película anterior» por «Ver el Coloso» y reproducir únicamente su fragmento.
- Oscurecer la ceniza hacia gris y ampliar mucho su cobertura alrededor del jugador, también al girar y mirar detrás.
- Al terminar la introducción, mostrar El Pasado de noche, sin el sol visible.
- Tras la introducción, aparecer en la cueva de **353, 63, -742**, con espacio para recorrer el mapa.
- Añadir una luz que guíe desde esa zona hacia la salida.
- Conservar la luz de salida y aumentar mucho el brillo de su núcleo. El usuario confirmó que se refiere a El Pasado, no al lobby.
- Revisar la destrucción de las casas, especialmente la de **212, 75, -850**, que el usuario ve prácticamente intacta.

Conservar el paquete unificado, las otras mejoras y el progreso. Preparar y probar en copias cerradas; no intervenir en la partida abierta ni controlar Minecraft. La entrega vigente de esta beta corresponde al mundo normal. No reactivar reinicios o apagados históricos.

## Estado al recibir «no me controles el PC»

No se controlaron ventanas, teclado ni ratón. Se respeta la nueva indicación: no abrir/cerrar el cliente ni realizar revisión visual; instalación pendiente. El mundo oficial y Shared siguen en 0.8.9, sin escrituras de esta revisión.

Fuente candidata: rama `codex/past-review-20261206`. Incluye eliminación del rótulo Misiones y de fondos de títulos vacíos/internos, indicador solo tras atacar (incluye limpieza al salir de película), ceniza gris con semianchos 24/8 sin desplazamiento lateral, núcleo blanco con tres capas, aparición centrada en el bloque 353/63/-742 y guía por 178 celdas transitables. «Ver el Coloso» dura 18,93 s con audio recortado desde la toma original. El actor se precarga y recibe `Entity.playAnimation` una vez; se conserva cada canal aprobado, se retira el reloj personalizado de la animación y se usa un identificador nuevo.

**La inmovilidad visual sigue pendiente de confirmación en el cliente.** El BDS confirma que acepta la reproducción, las propiedades y el flujo; no muestra los huesos renderizados. No afirmar que se vio moverse.

Preparación de terreno (NO instalada): casa señalada con 229 bloques retirados, 42 bordes deteriorados y 9 bloques de escombro apoyado. Se preparó un cierre oscuro exterior de 270.028 bloques de aire bajo el techo existente para ocultar el sol lateral sin cambiar la hora global. Este cierre necesita revisión visual, especialmente con poca distancia de renderizado; no garantiza por sí solo un cielo nocturno idéntico en móvil. La pregunta sobre noche global/local no recibió respuesta; se conserva por defecto el reloj global.

El stage conserva exactamente 38.364 registros ajenos a la delta. Una copia cerrada verificada del mundo actual encontró seis celdas cambiadas en dos subchunks; la delta se rebasa por celda y conserva esos cambios, sin conflictos en las celdas que se editarán. Volver a validar contra una copia cerrada reciente antes de instalar: el jugador puede seguir cambiando el mapa.

Validación: la ejecución nativa `native-r2` terminó correctamente, 204 registros y 494 comprobaciones de recorrido, cámara, Coloso, controles, retorno e inventario, sin errores. Un primer ensayo detectó una celda de ruta aún no disponible; el segundo comprobó el recorrido completo con el mismo código jugable. La suite completa de 79 pruebas tuvo un fallo de codificación de UI; se restauró UTF-8 y pasaron las cinco pruebas de esa suite más las cuatro nuevas. El candidato r2 tenía esa codificación anterior: no instalarlo. Falta una nueva pasada nativa de primera aventura completa y la revisión visual; no iniciar juegos o laboratorios mientras el usuario está usando el equipo.

Archivos de trabajo: `.local/past-review-20261206/`, informe nativo `native-r2/native.json`, delta rebasada `terrain-current-delta.zip`, vista calculada `house-before-after.png`. La vista calculada no es una captura del juego. Se mantienen intactos los exports oficiales 0.8.9 y todos los servidores ajenos. El BDS desechable terminó con `Quit correctly`.

## Instalación 0.8.10 y revisión del cliente (06/12/2026)

El usuario autorizó continuar. Instalado en WARLAND 3 BETA y Shared con respaldo completo cerrado: un BP/RP, mismas UUID, 1.358 archivos exactos. La edición de terreno cambió 1.102 subchunks de El Pasado y conservó 40.164 registros ajenos exactos, incluidos jugadores, inventarios, cuentas y temporada. Se rebasaron dos subchunks para preservar seis celdas modificadas por el usuario. No se reinició progreso ni se modificó el servidor 19152 (archivos todavía 0.7.8).

79 pruebas de proyecto aprobadas. BDS: 204 registros + 494 comprobaciones de regresión y 204 + 80 de primera aventura, sin errores y cierre correcto. Estas pruebas no garantizan la apariencia del cliente.

Revisión visual REAL posterior: el usuario abrió el mundo y ejecutó /warland:cinematica porque el control no pudo enviar clics (SendInput, GetLastError=87). Se observó la toma corta y la ausencia del rótulo Misiones. **El Coloso sigue quieto**, confirmado también por el usuario; no afirmar corregida su reproducción. El indicador de espada permanecía visible y El Pasado volvió a un ambiente azul claro al terminar, con visión nocturna activa. Son fallos pendientes de la entrega instalada, no resultados aprobados. Aparición en cueva y guía aún sin comprobación visual.

Respaldo: backups/past-review-0810-20261206. Informes: outputs/past-review-20261206/installation.json y client-review.json. Addon completo en esa carpeta y exports/WARLAND.mcaddon, SHA256 bd47a51c2949c8f1d4410423dc1d6e9b537c8d77dd043656a625835c5f1353d7. Fuente: .runtime/beta-ready-worktree, rama codex/past-review-20261206. No reinstalar la delta de terreno ni volver a reiniciar jugadores.


## Vigente: Coloso en movimiento y ambiente oscuro 0.8.12 (06/12/2026)

Instalado en **WARLAND 3 BETA** y Shared, un BP/RP con las mismas UUID y 1.358 archivos exactos. Actualización exclusiva de paquetes: DB sin abrir y todos los archivos ajenos a packs/referencias idénticos al respaldo. Sin reinicio de jugadores ni nueva edición del terreno. Servidor 19152 sin modificar ni reiniciar; sus archivos siguen en 0.7.8, sin paridad con esta beta.

Causa real del Coloso: Minecraft Windows 26.65 rechazaba 69 eventos con `bind_to_actor: true`. Se omite ese valor (el enlace al actor es el predeterminado); se conservan los diez `false` de desaparición y todos los canales de las poses aprobadas. Revisión REAL realizada por el agente con lanzamiento por AppID y teclado: cabeza girando, brazo derecho levantándose, esfera morada en la palma y desaparición con nube. Ya no está inmóvil. Las mismas geometría, animación y partículas observadas en 0.8.11 se conservan byte por byte en 0.8.12. No se afirma captura del cierre exacto de cuatro fotogramas ni FPS Android.

Indicador de espada oculto al inicio y en reposo, con activación únicamente después de atacar. Se verificó visualmente su ausencia en reposo y se probó automáticamente la activación/retirada. El Pasado se vio oscuro y neutro, sin velo azul; se suspende solo la visión nocturna dentro de la dimensión y se restaura su duración restante al salir. El reloj global no cambia. Conserva ceniza gris, radio ampliado, cueva 353/63/-742, guía, salida reforzada y casa derruida de 0.8.10.

0.8.12 añade cierre explícito `WL_PAST|OFF` (el título vacío dejaba franjas y HUD oculto) y memoria local del saldo para que no copie códigos ajenos. Revisión visual final completada en 0.8.12: al terminar vuelven hotbar y saldo numérico, se retiran las franjas y no aparecen códigos internos. También se vio el indicador con WL_ATK|50 y su retirada con WL_ATK|OFF; el disparo por ataque se verificó automáticamente, sin afirmar un golpe de supervivencia capturado. El aviso del firewall dejó de bloquear el cliente; no se automatizó ni se cambiaron permisos. No declarar cero errores globales del cliente: permanecen tres avisos antiguos del parser de dimensión y uno del estado vacío del Impostor, ajenos a la animación del Coloso.

Validación: 81 pruebas de proyecto; BDS 1.26.60.6 con 204 registros y 496 comprobaciones, cero errores nativos y Quit correctly. Una primera sonda leyó un chunk de ruta antes de cargar; se corrigió únicamente la espera del ensayo, manteniendo las 178 celdas verificadas. Respaldo final `backups/past-client-0812-20261206`; intermedio 0.8.11 en `backups/past-client-0811-20261206`. Informes `outputs/past-client-0812/`; pruebas visuales iniciales y logs privados en `outputs/past-client-0811/client-review.json`. No reinstalar deltas históricas.

Completo `exports/WARLAND.mcaddon`, SHA256 c8e72ddce123a7df4c16423d6965d1e7a14260d9f9e88db91ef2aab1faf66fd3. Fuente `.runtime/beta-ready-worktree`, rama `codex/past-review-20261206`, Base 0.6.37 / UmbralLoading 1.1.32. Publicar la rama no integra main/Pages. El agente guardó y cerró Minecraft y restauró únicamente content_log_file a 0; las demás opciones se conservaron. Informe final outputs/past-client-0812/client-review.json.

Referencia de UI consultada para la memoria local: https://wiki.bedrock.dev/json-ui/preserve-title-texts.html. La comprobación del cliente es la evidencia de movimiento; BDS por sí solo no lo prueba.
