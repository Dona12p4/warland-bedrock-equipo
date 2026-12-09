## Instalado: continuidad de El Pasado y corazon 0.8.19 (08/12/2026)

WARLAND 3 BETA y Shared actualizados con Minecraft cerrado y respaldo completo verificado `backups/past-continuity-0819-20261208`. Un BP/RP, mismos UUID, 1.371 archivos exactos. SOLO paquetes/referencias: DB sin abrir y 23 archivos ajenos a paquetes identicos al respaldo. Inventarios, Warcoins, misiones, parcelas, temporada y terreno conservados. No repetir migraciones, deltas historicas ni reinicios. Export `exports/WARLAND.mcaddon`, SHA256 f4d61bffc13a8fa68e19e09eb24282b31f64f5953edafd0fcd59f6744f2589ba.

Musica privada con un SoundInstance nativo y bucle, sin reinicio en el Coloso ni corte al cruzar la salida. Continua durante la llegada y se desvanece cuatro segundos despues de terminar. Conserva efectos de mano/TP; Reverse/Drama acompanan a 35% durante este recorrido, sus pruebas independientes mantienen volumen. Cuatro golpes Mixkit a 0/140/210/380 ms del glitch27,5s y trueno al aparecer en cueva28s. Carga cubierta antes de mover al jugador, negro renovable de maximo10s; no interpola entre tomas ni a traves del techo y restaura cuerpo antes de liberar camara. Idle respira con pecho/hombros/capa y ambos punos cerrados; geometria, texturas y actuacion aprobada conservadas.

Corazon de3s con graves conservados: referencia totem vanilla local -11,63LUFS, final -11,73LUFS (0,10LU de diferencia), pico -0,42dBTP sin saturar. Categoria Jugadores como el totem, no espacial para mantener volumen al moverse. Muestra vanilla no redistribuida. Glitch original/OGG suelto ignorados en Git/Pages; constructor local con SHA y licencia, incorporado al addon final.

104 pruebas completas +7 de catalogo finales; check31modulos/1.458archivos. BDS1.26.70.3:204+93 recorrido/multijugador,204+565 regresion+1SoundInstance y204+95 llegada+1SoundInstance con recursos finales. Ultima diferencia del final respecto del recorrido/regresion: solo OGG de cuatro golpes, validado por senal y sonda final; BP identico.4.113 comparaciones de recursos; instrumentacion limitada a main/manifest. Cero errores finales, Quit correctly. La primera prueba detecto holdTime20 no admitido, corregido a10 y repetido; no fue instalada. Sin control visual/escucha del cliente ni medicion Android.

Fuente `C:/Users/USER/.codex/worktrees/past-continuity/WARLAND`, rama `codex/past-continuity`; Base0.6.44/LobbyBP1.2.10/HUD1.1.38. Candidato instalado `.local/complete-continuity-0.8.19-final`. Informes `outputs/past-continuity-0819/` (installation, final-audit, installed-packs, native-correspondence, heart-validation y glitch-validation). Guia `docs/CONTINUIDAD-EL-PASADO.md`. Servidor19152 ya pausado, permanece0.7.8 con hold=true: no se inicio/detuvo/actualizo, sin paridad. Main/Pages no integrados. No quedan instalaciones pendientes de esta entrega.

## Instalado: menu y compatibilidad Minecraft 26.70, completo 0.8.18 (08/12/2026)

WARLAND 3 BETA y Shared actualizados con Minecraft cerrado y respaldo verificado `backups/menu-2670-0818-20261208`. Un BP/RP, mismos UUID y 1.370 archivos exactos; solo cuatro archivos del completo cambian respecto a 0.8.17. DB sin abrir y 17 archivos ajenos a packs/referencias identicos al respaldo. Sin reset de inventarios, Warcoins, parcelas, misiones, temporada o terreno. Export `exports/WARLAND.mcaddon`, SHA256 3fc10f8e14cc0d74e06e45f25ad54d638e214927ebab838e32992a17913879b8.

Causa reproducida del palito inerte y `/warland:menu` desconocido: Windows se actualizo a 1.26.7003.0 y rechaza @minecraft/server 2.12.0-beta. La carga fallaba antes de ejecutar scripts. Base0.6.43 y el completo usan 2.13.0-beta, minimo Minecraft1.26.70. Es la excepcion Beta ya existente; no se activa ningun experimento ni se actualiza el juego automaticamente. Mantener esta compatibilidad al construir desde fuentes; no reconstruir con el manifiesto anterior.

Menu no comestible conservado; apertura en BEFORE sin quitar cancelaciones de El Pasado/parcelas y con supresion de duplicados. Se prueba tambien ejecutar el comando real. LobbyBP1.2.9 corrige el reloj de llegada: camara cada intervalo existente de dos ticks y chispas por plazo, evitando que una paridad opuesta al inicio congele ambas. Sin cambio de trayectoria, tiempos, audio, modelo, gesto, PNG, cristal, ceniza ni particulas del Coloso. Los otros 1.366 archivos son identicos.

101 pruebas de proyecto pasan. En BDS oficial1.26.70.3, mismo candidato final:204 registros+44 menu+95 llegadas/HUD y204+87 primera aventura/multijugador; cero errores, Quit correctly. Correspondencia2.740 archivos, solo instrumentacion de prueba en main/manifest. Regresion204+565 tambien paso antes de la unica delta final del reloj de llegada, cubierta por recorrido/audio finales y casos pares/impares. El ensayo inicial de particulas esperaba insuficientemente al chunk tras TP; se corrigio la espera de la sonda, sin omitir aserciones. Sin revision visual del cliente ni Android. El usuario tiene pendiente confirmar palito y comando.

Informes `outputs/menu-client-2670/installation.json`, `final-audit.json`, `native-correspondence.json` y nativos finales. Fuente `C:/Users/USER/.codex/worktrees/menu-client-2670/WARLAND`, rama `codex/menu-client-2670`; juego d3c2d2c. Servidor19152 sigue intacto en0.7.8 y hold=true, no hay paridad. No iniciarlo/detenerlo ni instalar alli por inferencia. Main/Pages no integrados. No repetir esta instalacion, deltas de terreno ni migraciones historicas.

## Instalado: menu no consumible y entrega conjunta 0.8.17 (08/12/2026)

Instalacion unica coordinada, autorizada por el usuario en el chat de ceniza. Minecraft cerrado y respaldo verificado en `backups/ash-four-chunks-20261208`. WARLAND 3 BETA y Shared contienen un solo BP/RP, mismas UUID y 1.370 archivos exactos. Fuente `C:/Users/USER/.codex/worktrees/past-guide-portal/WARLAND`, rama `codex/menu-no-consumible`, commit jugable c05cf7f; candidato `.local/complete-menu-ash-0.8.17`, SHA256 c9de1595094df50315fe4568dc5eaee2e53f4ec53f390c555201b9943d3bd369. Base0.6.42/HUD1.1.37, Lobby1.2.8 y Dark0.15.3.

El palito WARLAND y cuatro accesos antiguos ya no son comida: sin food, eat ni duracion artificial. Componente de uso en aire/bloque, boton tactil conservado, apertura sin reemplazar la pila y supresion de duplicados por jugador. Reintento limitado de UserBusy durante diez ticks; cerrar voluntariamente se respeta. IDs y `/warland:menu` conservados. Prueba real `useItemInSlot` de cinco IDs en tres modos y uso sobre bloque; no revision visual del cliente.

Integra AMBOS candidatos0.8.16 que nunca se instalaron por separado: encuentro275/62/-782 de espaldas y pelicula aprobada en tres cuartos, repeticion completa/cueva, logo compacto fuera del titulo vanilla; cristal vanilla con siete fases y migracion acotada que conserva cambios; HUD solo Warcoins oculto durante escenas. Incorpora ceniza privada hasta64bloques de1f0fd48, sin tope de cuatro zonas, presupuesto3.264particulas de ceniza por cliente. No modifica niebla, modelo, gesto, desaparicion de1.200particulas ni audios0.8.15. No se midio FPS movil.

100pruebas completas y check31modulos/1.456archivos. Mismo candidato en BDS1.26.60.6:204+565regresion,204+530cristal+38menu,204+87primera aventura y204+95llegadas/HUD; cero errores/storm_error, Quit correctly. Correspondencia5.480comparaciones sin diferencias salvo instrumentacion de ensayo. Informe `outputs/menu-no-consumible-0817/`; instalacion `outputs/ash-four-chunks-20261208/installation.json`.

Instalacion SOLO de paquetes/referencias: DB sin abrir, todos los archivos no-pack identicos, sin reinicio de inventarios, saldos, parcelas, misiones, equipos, temporada o terreno. No aplicar deltas historicas ni importar DB de laboratorio. El constructor de cristal actuara al cargar el lobby, como estaba aprobado. Servidor19152 no actualizado ni reiniciado, sigue0.7.8 con hold=true; no hay paridad y no se debe afirmar abierto. Sin control del cliente en esta ronda. Publicar la rama no integra main/Pages.

Auditoria independiente final: `outputs/ash-four-chunks-20261208/final-audit.json` y `installed-packs.json` confirman mundo/Shared exactos,17archivos no-pack conservados y `exports/WARLAND.mcaddon` con el mismo SHA final. No quedan candidatos0.8.16 pendientes de instalar.

## Preparado, NO instalado: encuentro y repeticion 0.8.16 (06/12/2026)

El usuario juega y ordena trabajar en segundo plano: no controlar ni cerrar Minecraft, no abrir/copiar/modificar su DB, no instalar ni detener servidores. Mundo normal WARLAND 3 BETA y Shared siguen0.8.15; export oficial conservado. Servidor19152 sin tocar.

Candidato `C:/Users/USER/.codex/worktrees/past-guide-portal/WARLAND/.local/complete-encounter-0.8.16-final`, rama `codex/past-encounter-replay`. Un BP/RP, mismas UUID,1366 archivos. SHA256 e5a62c5b863806115896f1a6a74498f29ddd166239c07273d7a0645a5d70d9e2. Base0.6.41/HUD1.1.36. Informes y addon en `outputs/past-encounter-0816-candidate/`; no sustituir export oficial antes de instalar.

Correccion del usuario: encontrar de espaldas no significa cambiar la pelicula. Coloso275/62/-782, yaw90 hacia el oeste. Camara de tres cuartos/FOV55 anterior restaurada exactamente y transformada con el actor. Modelo, animacion, mano y rastro1200 particulas intactos. Guia adaptada sin editar terreno ni agua; conserva parkour. Repetir introduccion y recorrido rearma solo la marca de encuentro del solicitante al completar la intro, deja etapa guia, aparece en cueva y bloquea salida hasta completar el encuentro. Cancelar no reinicia marcas; no modifica inventarios, saldos, misiones, equipos, parcelas ni temporada.

PNG reducido a42%/max300 sobre negro y38%/max260 en Reverse. Dibujo fuera del stack de titulos vanilla; todos los paquetes internos se excluyen del titulo/fondo normal. El control persistente usa alpha1 y visibilidad explicita, no una animacion de fabrica que podria terminar antes de llegar. Negro6,2s, audios y resto de0.8.15 conservados.

91 pruebas completas y5 focalizadas finales de HUD. BDS1.26.60.6:204+561 regresion y204+87 primera aventura/multijugador, cero errores, Quit correctly y servidores preexistentes preservados. Los BP y todos los recursos nativos del final son exactos al candidato probado; unica delta posterior: alpha del HUD, verificada por5 pruebas.191 posiciones de camara/visibilidad y luces comprobadas en ZIP cerrado. No control visual del cliente ni Android. Ver `docs/ENCUENTRO-REPETIBLE.md`. Instalar despues solo con cierre y respaldo, packs/Shared sin abrir DB; no reiniciar progreso ni aplicar deltas de terreno historicas. No hay paridad con19152.

## Preparado, no instalado: cristal de vidrio y HUD 0.8.16 (06/12/2026)

El usuario aplazó expresamente la instalación: «DESPUES». No tocar el mundo abierto ni instalar automáticamente cuando se cierre. WARLAND 3 BETA y Shared conservan 0.8.15; servidor19152 no se modificó ni reinició. El export oficial sigue en la versión instalada.

Candidato completo en `C:/Users/USER/.codex/worktrees/arrival-audio/WARLAND/.local/complete-hud-crystal-0.8.16-final`, rama `codex/hud-cristal-lobby`. Un BP/RP, mismas UUID,1368 archivos, SHA2563337ebbeb2fa2564b7fc874024180c3c1dc1706ceab3e9bff24085e52be03393. Integra fb72963 y conserva guía/portal/logo0.8.15, perspectiva trasera, rastro del Coloso y audio (PCM idéntico; serial OGG regenerado).

Centro construido con vidrio blanco vanilla escalonado y linternas marinas interiores; ningún bloque nuevo ni escalera de vidrio personalizada. Siete fases existentes, luz central siempre visible, patio7×7 y cuatro entradas conservados. Migración acotada al cargar el lobby, hasta48celdas/3ms por tick, reanudable; protege contenedores y ediciones de jugadores. Conserva índices y progreso de la cronología manual. Semanas posteriores siguen pendientes.

Solo Warcoins arriba a la derecha; sin Misiones/Keep en el HUD. Panel completo oculto en cinemáticas, incluida llegada, El Pasado, devorar y muerte; recupera saldo sin borrar misiones ni seguro.96 casos de proyecto comprobados (dos fallos iniciales de guía/codificación corregidos y nueve casos afectados repetidos). BDS1.26.60.6:204registros+530cristal,204+95llegadas/HUD y204+565regresión; cero errores finales, Quit correctly. Los27archivos del cristal probados son idénticos en el integrado; el final solo corrige el texto del nombre de los dos manifiestos respecto a la última sonda. Sin revisión visual del cliente ni FPS móvil.

Informes `outputs/hud-crystal-20261206/`; guía `docs/CRISTAL-LOBBY-Y-HUD.md`. No instalar el candidato anterior0.8.15 de este chat, nunca instalado: era anterior a la actualización del otro chat. Para instalar posteriormente, revalidar el vigente, respaldar cerrado y conservar DB/progreso. Publicar la rama no integra main/Pages.

## Vigente instalado: guia, portal y logo 0.8.15 (06/12/2026)

Instalado con Minecraft cerrado y respaldo verificado en **WARLAND 3 BETA** y Shared. Un BP/RP, mismas UUID, 1.366 archivos exactos. Actualizacion SOLO de packs: DB sin abrir y todos los archivos ajenos a packs/referencias identicos. Inventarios, saldos, parcelas, misiones, temporada y terreno conservados. No repetir reinicios ni deltas historicas. Respaldo `backups/past-guide-0815-preinstall-20261206`; informes `outputs/past-guide-0815/`.

Retirada la bolita movil. Luz real 8 a15 en onda cada5 s sobre el camino y plataformas originales de parkour; se abandona el desvio seco final, sin modificar agua ni plataformas. Coloso con luz local en la espalda, yaw180 y camaras traseras (puente y Ver el Coloso). Modelo/gesto/TP conservados. Incorpora b9dddc1 del chat coordinado:1.200 particulas desligadas, vida9–11 s y rastro4,6–6,6 s despues del retorno del control. Sin medicion Android.

Portal por contacto y cruce entre ticks, sin permanencia ni requisito de origen guardado para ir al lobby. Precarga del destino; TP y llegada en el mismo tick cuando esta cargado. El callback diferido playerSpawn ya no recupera/cancela una llegada activa. Pruebas Reverse/Drama desde cualquier lugar, conservando bloqueos de otra escena/muerte y autorizacion administrativa; no marcan primera entrada completada.

Drama tiene negro y PNG Minecraft durante6,2 s (cinco segundos mas), misma bajada, impacto a14,2 s y fin17,3 s. Reverse conserva11,1 s. Audio mas alto con limitador y mezclas sin saturacion; musica ambiental0,8/viento0,6. PNG RGBA tambien sustituye los labels de llegada. Se conservan originales Mixkit privados/licencia y constructor local.

90 pruebas de proyecto aprobadas. BDS1.26.60.6:204 registros+565 regresion,204+87 primera aventura y204+91 audio/recuperacion/pruebas remotas, cero errores finales y Quit correctly. Los13 archivos de llegada/audio/HUD del final son identicos a la sonda de audio. El primer ensayo de regresion solo fallo en una asercion obsoleta que exigia camara lateral; se sustituyo por la comprobacion trasera solicitada y se repitio. Sin control visual del cliente ni escucha/Android en esta ronda.

Servidor19152 no modificado ni reiniciado: ya estaba detenido y `hold.json` permanece identico. Sus archivos siguen0.7.8; NO hay paridad con esta beta. Fuente `C:/Users/USER/.codex/worktrees/past-guide-portal/WARLAND`, rama `codex/past-guide-portal`, Base0.6.40/LobbyBP1.2.7/UmbralLoading1.1.35. Completo `exports/WARLAND.mcaddon`, SHA25660e38b8087211d1279d161c08b0f0e0380b736147a4a9654782c8b4b3939de8b. Publicar rama no integra main/Pages. Guia `docs/GUIA-PORTAL-Y-LOGO.md`.

## Vigente: dos llegadas con audio Mixkit 0.8.14 (06/12/2026)

Instalado con respaldo cerrado en **WARLAND 3 BETA** y Shared. Un BP/RP, mismas UUID, 1.366 archivos exactos. Integra la fuente y conserva el terreno del encuentro/ruinas/guía 0.8.13 que otro chat acababa de instalar. Esta entrega cambia solo 13 archivos de paquetes (4 nuevos); DB sin abrir, inventarios, progreso y TODOS los archivos ajenos a packs/referencias idénticos al respaldo. No reinstalar la delta del puente ni reiniciar jugadores. Servidor19152 sin tocar ni reiniciar, sigue sin paridad con esta beta.

Reverse por defecto: Reverse Cinematic Impact Trailer en la bajada y Movie Logo Intro Impact al suelo a8s; fin11,1s. Alternativa Drama: logo WARLAND sobre negro1,2s, luego la misma espiral/toma distante/descenso; clímax e impacto a9,2s, fin12,3s. Deep Cinematic Wind Hum guardado para después. Sonidos por jugador y categoría UI, independientes de Música; recuperación/cancelación cierra pantalla, audio, cámara y permisos propios. Administración > El Pasado y llegadas permite probar/elegir; comandos `/warland:llegada_reverse`, `/warland:llegada_drama`, `/warland:llegada_usar_reverse`, `/warland:llegada_usar_drama`. La prueba requiere estar dentro de la luz del lobby.

88 pruebas de proyecto; BDS1.26.60.6 con204 registros+30 comprobaciones de audio/variantes/concurrencia/recuperación y204+559 de regresión de El Pasado. Cero errores nativos finales y Quit correctly. La primera regresión leyó el bloque de llegada antes de cargar: se añadió espera limitada solo en la sonda; las aserciones se conservaron. No control visual ni escucha dentro de Minecraft, no FPS móvil medidos. Mezclas sin saturación, tres OGG359.288 bytes.

Los originales Mixkit y OGG individuales se excluyen de Git/Pages por licencia. `tools/prepare_arrival_audio.py --download` obtiene cuatro originales por SHA256; el constructor y preparador del laboratorio materializan los recursos locales. El catálogo documenta todos los sonidos y enlaza Mixkit, sin redistribuir pistas sueltas. El addon completo incorpora los tres efectos usados.

Fuente `C:/Users/USER/.codex/worktrees/arrival-audio/WARLAND`, rama `codex/llegada-audio-mixkit`, Base0.6.39/Lobby1.2.6/UmbralLoading1.1.34. Completo `exports/WARLAND.mcaddon`, SHA256c297f4e7264b5f038c809e671ed1e66b6fb36c5fc66d2e6cc2588b58a28ae189. Respaldo `backups/arrival-audio-0.8.14-preinstall-20261206`; informes `outputs/arrival-audio-20261206/installation.json`, `native-arrival-integrated.json`, `native-regression-integrated.json` y `audio-validation.json`. Publicar rama no integra main/Pages. Vista previa local guardada; servidor de comparación y apertura file:// bloqueados por herramientas, no se afirmó mostrada.

## Preparado, NO instalado: encuentro y ruinas 0.8.13 (06/12/2026)

Orden vigente: trabajar en segundo plano mientras el usuario juega. No controlar ni cerrar Minecraft, no editar/copiar la DB abierta ni detener servidores. El mundo normal WARLAND 3 BETA y Shared siguen en 0.8.12; servidor19152 conserva 0.7.8. `exports/WARLAND.mcaddon` NO se sustituyó.

Candidato conjunto en `.runtime/beta-ready-worktree`, rama `codex/past-bridge-encounter`, `.local/complete-bridge-0.8.13-ready`. Un BP/RP, mismas UUID,1362 archivos; Base0.6.38/UmbralLoading1.1.33. Completo privado `outputs/past-bridge-0813-candidate/WARLAND.mcaddon`, SHA2563523daaa38e7a9cd790aca4637a35b4c6de5bf2d49d8cebf3462188e37653e76. Incorpora textos/letrero y guía del chat coordinado, además de todos los cambios anteriores.

Último plano y glitch sobre la cueva; aparece dentro353.5/63/-741.5. Actor298.5/64/-782.5 mirando alrededor, requiere verlo30ticks antes de la toma; al terminar retorna a cada posición y habilita salida. Cancelo/muerte/desconexión no desbloquean. La animación aprobada permanece intacta. Ruinas8043 bloques retirados/215 escombros apoyados; camino seco167 celdas. Guía blanca móvil cada40ticks, iluminación temporal del camino, fuentes antiguas apagadas. Cueva conserva geometría;32 fuentes/decoraciones luminosas se apagan allí. Delta combinada360 subchunks, intacto y registros de contenedores conservados. No reiniciar progreso.

Pruebas:84 casos completos+3 focalizados de textura blanca (85 distintos); BDS1.26.60.6 con204+559 regresión y204+87 recorrido, cero errores y Quit correctly; servidores existentes preservados. Incluye corrección de persistencia del suelo seco en ticks impares. Sin revisión visual cliente/Android en esta ronda. Detalles en `docs/ENCUENTRO-COLOSO-PUENTE.md`; informes privados en `outputs/past-bridge-0813-candidate/`. Plano de bloques NO es captura del cliente.

Instalación pendiente: respaldo cerrado, revisión de versión actual y rebase por celda de `terrain-delta.zip`; abortar ante cambios incompatibles, preservar progreso y demás dimensiones. No importar la DB de laboratorio. No ejecutar migraciones/reinicios históricos ni afirmar que el candidato ya está instalado. Una sola futura instalación coordinada; no hay paridad con19152.

## Vigente: Coloso en movimiento y ambiente oscuro 0.8.12 (06/12/2026)

Instalado en **WARLAND 3 BETA** y Shared, un BP/RP con las mismas UUID y 1.358 archivos exactos. Actualización exclusiva de paquetes: DB sin abrir y todos los archivos ajenos a packs/referencias idénticos al respaldo. Sin reinicio de jugadores ni nueva edición del terreno. Servidor 19152 sin modificar ni reiniciar; sus archivos siguen en 0.7.8, sin paridad con esta beta.

Causa real del Coloso: Minecraft Windows 26.65 rechazaba 69 eventos con `bind_to_actor: true`. Se omite ese valor (el enlace al actor es el predeterminado); se conservan los diez `false` de desaparición y todos los canales de las poses aprobadas. Revisión REAL realizada por el agente con lanzamiento por AppID y teclado: cabeza girando, brazo derecho levantándose, esfera morada en la palma y desaparición con nube. Ya no está inmóvil. Las mismas geometría, animación y partículas observadas en 0.8.11 se conservan byte por byte en 0.8.12. No se afirma captura del cierre exacto de cuatro fotogramas ni FPS Android.

Indicador de espada oculto al inicio y en reposo, con activación únicamente después de atacar. Se verificó visualmente su ausencia en reposo y se probó automáticamente la activación/retirada. El Pasado se vio oscuro y neutro, sin velo azul; se suspende solo la visión nocturna dentro de la dimensión y se restaura su duración restante al salir. El reloj global no cambia. Conserva ceniza gris, radio ampliado, cueva 353/63/-742, guía, salida reforzada y casa derruida de 0.8.10.

0.8.12 añade cierre explícito `WL_PAST|OFF` (el título vacío dejaba franjas y HUD oculto) y memoria local del saldo para que no copie códigos ajenos. Revisión visual final completada en 0.8.12: al terminar vuelven hotbar y saldo numérico, se retiran las franjas y no aparecen códigos internos. También se vio el indicador con WL_ATK|50 y su retirada con WL_ATK|OFF; el disparo por ataque se verificó automáticamente, sin afirmar un golpe de supervivencia capturado. El aviso del firewall dejó de bloquear el cliente; no se automatizó ni se cambiaron permisos. No declarar cero errores globales del cliente: permanecen tres avisos antiguos del parser de dimensión y uno del estado vacío del Impostor, ajenos a la animación del Coloso.

Validación: 81 pruebas de proyecto; BDS 1.26.60.6 con 204 registros y 496 comprobaciones, cero errores nativos y Quit correctly. Una primera sonda leyó un chunk de ruta antes de cargar; se corrigió únicamente la espera del ensayo, manteniendo las 178 celdas verificadas. Respaldo final `backups/past-client-0812-20261206`; intermedio 0.8.11 en `backups/past-client-0811-20261206`. Informes `outputs/past-client-0812/`; pruebas visuales iniciales y logs privados en `outputs/past-client-0811/client-review.json`. No reinstalar deltas históricas.

Completo `exports/WARLAND.mcaddon`, SHA256 c8e72ddce123a7df4c16423d6965d1e7a14260d9f9e88db91ef2aab1faf66fd3. Fuente `.runtime/beta-ready-worktree`, rama `codex/past-review-20261206`, Base 0.6.37 / UmbralLoading 1.1.32. Publicar la rama no integra main/Pages. El agente guardó y cerró Minecraft y restauró únicamente content_log_file a 0; las demás opciones se conservaron. Informe final outputs/past-client-0812/client-review.json.

## Instalación 0.8.10 y revisión del cliente (06/12/2026)

El usuario autorizó continuar. Instalado en WARLAND 3 BETA y Shared con respaldo completo cerrado: un BP/RP, mismas UUID, 1.358 archivos exactos. La edición de terreno cambió 1.102 subchunks de El Pasado y conservó 40.164 registros ajenos exactos, incluidos jugadores, inventarios, cuentas y temporada. Se rebasaron dos subchunks para preservar seis celdas modificadas por el usuario. No se reinició progreso ni se modificó el servidor 19152 (archivos todavía 0.7.8).

79 pruebas de proyecto aprobadas. BDS: 204 registros + 494 comprobaciones de regresión y 204 + 80 de primera aventura, sin errores y cierre correcto. Estas pruebas no garantizan la apariencia del cliente.

Revisión visual REAL posterior: el usuario abrió el mundo y ejecutó /warland:cinematica porque el control no pudo enviar clics (SendInput, GetLastError=87). Se observó la toma corta y la ausencia del rótulo Misiones. **El Coloso sigue quieto**, confirmado también por el usuario; no afirmar corregida su reproducción. El indicador de espada permanecía visible y El Pasado volvió a un ambiente azul claro al terminar, con visión nocturna activa. Son fallos pendientes de la entrega instalada, no resultados aprobados. Aparición en cueva y guía aún sin comprobación visual.

Respaldo: backups/past-review-0810-20261206. Informes: outputs/past-review-20261206/installation.json y client-review.json. Addon completo en esa carpeta y exports/WARLAND.mcaddon, SHA256 bd47a51c2949c8f1d4410423dc1d6e9b537c8d77dd043656a625835c5f1353d7. Fuente: .runtime/beta-ready-worktree, rama codex/past-review-20261206. No reinstalar la delta de terreno ni volver a reiniciar jugadores.

## Vigente: glitch y aparición directa 0.8.9 (04/12/2026)

Instalado con respaldo cerrado en el mundo normal **WARLAND 3 BETA** y Shared: un BP/RP, mismas UUID y 1,355 archivos exactos. Conserva creativo administrativo0.8.7, garra, audio del corazón y Coloso nativo. El servidor19152 continúa en0.7.8, sin modificar ni reiniciar; no afirmar paridad ni volver a reiniciar jugadores.

Primera entrada: último plano intacto hasta27,5s, glitch de0,45s al mismo encuadre destruido, cuerpo real a28s y control en ese lugar a28,9s. Aparición seca281,5/64/-785,5, con ruta hasta la guía. No repite las tomas destruidas ni reproduce al Coloso automáticamente. Administración > El Pasado y llegadas permite repetir la introducción; `/warland:cinematica` y «Ver Coloso · película anterior» conservan el archivo completo.

Ceniza:256 trazos lejanos y64 cercanos por ráfaga, semianchos9 y4 bloques, hasta6.912 partículas de tormenta vivas en cuatro zonas compartidas. Conserva inclinación según caída/viento, vida corta y colisión; FPS móvil sin medir. Retorno desde agua solo después del contacto de pies/cuerpo; no se anticipa desde la orilla ni mientras cae por el aire. Puentes permitidos y excepción de creativo administrativo conservada.

Corrección del Coloso coordinada con la rama codex/coloso-movimiento-nativo: reproducción directa desde scripts.animate, reloj en anim_time_update y actualización de huesos fuera del encuadre. Poses, cámara y tiempos conservados; se retira solo el controlador sustituido mediante su hash previo. La sonda Molang nativa pasó3 comprobaciones, pero la apariencia del cliente sigue sin confirmar.

Validación conjunta:75 pruebas de proyecto; BDS1.26.60.6 con204 registros+315 comprobaciones de regresión y204+87 de primera aventura/multijugador. Cero errores nativos/auditados y Quit correctly. Sin control visual de Minecraft ni prueba Android. DB sin abrir y TODOS los archivos ajenos a packs/referencias idénticos; inventarios, progreso y terreno conservados.

Informes outputs/intro-glitch/installation-0.8.9.json, native-final-regression.json, native-final-journey.json y final-preservation.json. Respaldo backups/intro-glitch-0.8.9-preinstall-20261204T061136Z. Completo outputs/intro-glitch/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA256 a09d5ac1285184e1a6db01c63d6ba1b9fc834e1925d892b2438b1f46a3836203. Fuente .runtime/beta-ready-worktree, rama codex/beta-jugable, Base0.6.34/UmbralLoading1.1.29/Lobby1.2.5/Garra1.1.0. Publicar la rama no integra main/Pages. Candidatos anteriores de esta intro0.8.5/0.8.8 nunca se instalaron.

## Vigente: creativo de administradores en El Pasado 0.8.7 (04/12/2026)

Instalado con respaldo cerrado en el mundo normal **WARLAND 3 BETA** y Shared. Un BP/RP, mismas UUID y 1.354 archivos exactos. Conserva íntegros el Coloso nativo 0.8.6, la garra y los graves del corazón. Solo cambian el script de El Pasado y los dos manifiestos. El servidor19152 continúa en0.7.8, sin modificar ni reiniciar; no afirmar paridad.

DanielGamerSC y Hatsudemiku conservan el modo elegido al entrar, explorar y reconectar. `/gamemode creative @s` ya no vuelve automáticamente a Aventura. En creativo pueden construir, usar objetos y volar sin los retornos de borde/agua de los visitantes. La película mantiene su control temporal y restaura el modo anterior al terminar o cancelarse. Los demás jugadores conservan Aventura y las protecciones; un nombre visible falsificado no concede permisos. No reiniciar jugadores ni importar una DB de laboratorio.

Validación: 74 pruebas del proyecto y BDS1.26.60.6 con204 comprobaciones de registros y313 de El Pasado, modo administrativo, visitantes, cámara, Coloso y retorno. Cero errores y Quit correctly. Sin revisión visual de Minecraft ni medición Android. DB sin abrir y TODOS los archivos ajenos a packs/referencias idénticos al respaldo `backups/past-admin-preinstall-20261204-0052`.

Fuente `.runtime/pasado-admin-worktree`, rama `codex/pasado-admin-creativo`, Base0.6.33. Informes `outputs/past-admin/installation.json`, `native.json` y `resource-validation.json`. Completo `outputs/past-admin/WARLAND.mcaddon` y `exports/WARLAND.mcaddon`, SHA25676da72f5f4892705ea7e276aeffb35ab13f71a7cdcc2ce1b04ac50383794f22b. Publicar fuente y catálogo en la rama no equivale a integrar main/Pages.

## Vigente: Coloso nativo de la referencia 0.8.6 (04/12/2026)

Instalado con respaldo cerrado en el mundo normal **WARLAND 3 BETA** y Shared. Un BP/RP, mismas UUID y 1.354 archivos exactos. Incorpora y conserva la máquina de garra, sus seis peluches y el audio del corazón de 0.8.5, además de primera aventura, orillas protegidas, ceniza y textos anteriores. El servidor19152 permanece encendido en0.7.8; no se modificó ni reinició. No afirmar paridad con él ni reiniciar jugadores.

El plano final usa el actor 3D aprobado en Movimiento-Coloso: 56 huesos, 1.699 cubos y canales de movimiento/dedos de la referencia. Cierre brusco de la mano en cuatro fotogramas desde14,4s de la toma y desaparición a14,533333s; inicio del plano44,566667s y TP global59,1s. Cámara fuente y reloj compartido con interpolación del cliente. Se oculta al actor al emitir500 partículas desligadas de diez partes del cuerpo, conservándolo un segundo invisible antes de retirarlo. Se retiran379 PNG superpuestos y el reproductor del HUD, unos44,8MiB. Iluminación/partículas adaptadas al motor de Bedrock, no prometer identidad visual universal con el render externo.

Validación:74 pruebas de proyecto. BDS1.26.60.6: regresión184 registros+304 comprobaciones de recorrido/cámara/reloj/retirada; los archivos de esa prueba son idénticos en el final. Paquete final con garra:204 registros+25 comprobaciones de la máquina y204+30 de primera aventura/multijugador/recuperación. Cero errores y Quit correctly. Simulación del reloj a24/30/60/120FPS; no es una medición Android. Sin revisión visual de Minecraft, respetando la orden del usuario.

DB sin abrir y TODOS los archivos ajenos a packs/referencias idénticos al respaldo `backups/coloso-motion-preinstall-20261204-0040`. Informe `outputs/coloso-motion-native/installation.json`, recursos y comprobación de preservación en `resource-validation.json`, pruebas nativas junto a ellos. Comando administrador `/warland:cinematica`; salir `/warland:cinematica_salir`. No reejecutar la migración ni el instalador sobre esta versión.

Fuente `.runtime/coloso-motion-native`, rama `codex/coloso-movimiento-nativo`, Base0.6.32/UmbralLoading1.1.27/Lobby1.2.5/Garra1.1.0. Guía `docs/COLOSO-MOVIMIENTO-NATIVO.md`. Completo en `outputs/coloso-motion-native/WARLAND.mcaddon` y `exports/WARLAND.mcaddon`, SHA256 50f3db8734a38376567d487aea5b13b9e74c104611f0b5ee7ef5ee9559164e88. Publicar la rama no equivale a integrar main/Pages.

## Vigente: garra y graves del corazón 0.8.5 (04/12/2026)

Instalado con respaldo cerrado únicamente en el mundo normal **WARLAND 3 BETA** y Shared. Conserva la cinemática y las correcciones 0.8.4; un BP/RP, mismas UUID y 1.733 archivos exactos. El servidor19152 sigue encendido e intacto en0.7.8. No afirmar paridad ni detenerlo para igualarlo.

Máquina de garra de TheDarkness6859 integrada desde e5ca7ad: seis peluches, controles, premios únicos, protección de uso simultáneo y recogida solo por administradores. Comando `/give @s warland:claw_machine 1`. API estable2.10.0 para el módulo; sin nuevos experimentos. Corazón: graves reforzados +6dB a120Hz con limitador, ganancia medida4,66dB en30–150Hz, duración3s y sin audio de glitch. Categoría UI independiente de Música.

71 pruebas de proyecto, BDS1.26.60.6 con204 comprobaciones de registros y25 de la máquina/lobby/controles/premios; cero errores y Quit correctly. Audio sin saturación. Sin revisión visual ni FPS móvil. Todos los archivos ajenos a packs/referencias, incluidos DB/inventarios/progreso, idénticos. No se reinició ningún jugador ni se abrió la DB.

Fuente `.runtime/garra-audio-worktree`, rama `codex/garra-audio-beta`; Base0.6.31/HUD1.1.26/Garra1.1.0. No reconstruir sobre esta entrega desde un checkout anterior sin incorporar la máquina y el audio. Informes `outputs/claw-heart/installation.json`, `native.json`, `validation.json`, `audio/audio-validation.json`; respaldo `backups/claw-heart-preinstall-20261204-0032`. Completo `outputs/claw-heart/WARLAND.mcaddon` y `exports/WARLAND.mcaddon`, SHA256 b0695bf57e5a69a0c6defe504104f64af158b3b3d0b1c06b2699ee166f8c167d. Fuente y catálogo se publican en rama; main/Pages requieren integración. Guía `docs/GARRA-Y-CORAZON-BETA.md`.

## Vigente: Coloso grabado y ceniza inclinada 0.8.4 (04/12/2026)

Instalado en el mundo normal **WARLAND 3 BETA** y Shared: un BP/RP, mismas UUID y1.667 archivos exactos. El servidor19152 sigue encendido con0.7.8 por la excepción vigente de esta beta; no se modificó ni reinició. No afirmar paridad entre ambos destinos ni repetir el reinicio de jugadores.

La primera parte de WARLAND antiguo conserva la cámara del juego. Solo el plano final del Coloso, desde44,633s durante18,93s, usa379 imágenes del video aprobado a768×326 y20FPS. Un único control del HUD, fondo negro y proporción conservada; reloj compartido con el audio, salto de imágenes atrasadas sin acumular demora y limpieza al terminar/interrumpir. Es una secuencia grabada de imágenes, no un decodificador MP4. Añade44,80MiB dePNG y podría ocupar362MiB si todas las imágenes residieran enRGBA: memoria real y fluidez móvil sin medir. No prometer1080p ni apariencia/calidad universal comprobada.

Ceniza del mundo con eje largoY alineado a velocidad de caída y viento, conservando presupuesto/colisión. Durante exploración, detección de agua bajo los pies y el siguiente paso, retorno al último suelo seco y puentes permitidos. Excluye película, llegada y muerte; no edita terreno. La ceniza ya incluida en los fotogramas del video conserva su aspecto grabado.

Validación:71 pruebas de proyecto. BDS1.26.60.6 con184 registros+302 comprobaciones de recorrido/agua/puentes/cámara/reloj,184+30 de primera aventura/multijugador/desconexión y184 de carga final. Cero errores nativos o auditados y Quit correctly. El final0.8.4 solo corrige codificación de textos y versiones respecto al candidato0.8.3 probado: lógica e imágenes idénticas, comprobadas en final-text-verification.json. Sin revisión visual de Minecraft ni prueba Android, respetando la orden de no controlar el cliente.

Actualización de packs solamente, DB sin abrir y TODOS los archivos ajenos a packs/referencias idénticos. Respaldo inicial backups/cinema-screen-preinstall-20261204-0013; corrección final respaldada en backups/cinema-screen-text-preinstall-20261204. Informes outputs/cinema-screen/final-installation.json, native-regression.json, native-journey.json, native-final-loading.json y final-text-verification.json. Completo final outputs/cinema-screen/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA256 f89b2e1009c8d835f3504bef98dcd83a8d525555d4396ae70fe9d04568078c2a. Fuente Base0.6.30/Lobby1.2.5/UmbralLoading1.1.25, rama codex/beta-jugable. Main/Pages requieren integración separada; publicar la rama no los actualiza.

## Vigente: primera aventura y llegada 0.8.2 (03/12/2026)

Instalado únicamente en el mundo normal **WARLAND 3 BETA** y Shared, por la excepción vigente de esta beta. Un BP/RP, mismas UUID y1.286 archivos exactos. El servidor19152 continúa encendido con0.7.8; no se modificó ni reinició. No afirmar paridad entre destinos.

La primera entrada reproduce WARLAND antiguo, deja explorar las ruinas y buscar la guía blanca; cruzarla inicia la llegada del lobby. Guarda etapas por jugador, admite espectadores simultáneos con un actor compartido y conserva la película de los demás si alguien sale. Reconectar durante la búsqueda no repite la película; después de completar no repite la introducción. Las entradas durante una película en curso esperan la siguiente. No volver a ejecutar el reinicio de jugadores de0.8.1.

Rayos reforzados en el borde superior de las nubes, truenos individuales, espiral con fase continua y ráfagas cortas; sonido de absorción del creeper durante el descenso. Emblema gráfico transparente WARLAND 3 BETA dentro de la fábrica de títulos del HUD, con aparición y desvanecimiento. No equivale a un título vanilla visible. Detalles: docs/PRIMER-INICIO-BETA.md.

67 pruebas de proyecto aprobadas. BDS1.26.60.6:184 registros+29 comprobaciones de primera aventura/multijugador/recuperación, y184+294 de regresión del recorrido, cámara, Coloso y retorno. Cero errores y Quit correctly. Entre el candidato de primera aventura y el final solo cambió el orden de un registro JSON de sonido: semántica idéntica y BP idéntico. Sin revisión visual de Minecraft ni medición Android, respetando la orden del usuario.

Instalación de packs solamente: DB y TODOS los archivos ajenos a packs/referencias son idénticos; inventarios, progreso, temporada y terreno conservados. Respaldo cerrado verificado backups/first-journey-preinstall-20261203-2344. Informes outputs/first-journey/installation.json, native-journey.json, native-regression.json y resource-validation.json. Completo en outputs/first-journey/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA256 170617dff8d9680c85f1ed3cd9cce48cfb1eadb3a2675ed4cfb3b93d99b216ef. Fuente Base0.6.28/Lobby1.2.5, rama codex/beta-jugable. Publicación de la rama no equivale a integración en main/Pages.

## Vigente: WARLAND 3 BETA, mundo normal 0.8.1 (03/12/2026)

Fuente de esta entrega: `.runtime/beta-ready-worktree`, rama `codex/beta-jugable`. No reconstruir desde main antiguo sobre el mundo actualizado ni repetir el reinicio de progreso.

Por orden actual «no es el server es el mundo normal» y «el mundo como si no se hubiera abierto nunca», se instaló el completo 0.8.1 únicamente en el oficial cliente Móvil 3–4 GB, ahora llamado **WARLAND 3 BETA**. Conserva la misma carpeta e identidad del mundo. El servidor19152 quedó encendido, intacto en0.7.8: no afirmar paridad actual ni detenerlo para completarla por rutina. Esta excepción expresa sustituye el despliegue emparejado solo para esta entrega.

Respaldo cerrado verificado. Se reiniciaron13 registros de jugadores,6 cuentas,4 equipos, sus parcelas y el historial de pruebas; se retiraron monedas/controles antiguos de cajero y un registro de gateway del End. El mapa, construcciones, lobby y registros de generación se conservaron;40.198 registros de DB ajenos a la delta son idénticos. El reloj del mundo vuelve al inicio; la temporada queda sin iniciar, sin Primer Mandato ni tienda gratuita de pruebas. Primera llegada habilitada también para los nombres antiguos; administradores empiezan en supervivencia, conservando sus permisos.

Menú WARLAND con Misiones/Asegurar zona, contador sobre Warcoins y título WARLAND 3 BETA durante la llegada. Un BP/RP con1.284 archivos exactos en mundo y Shared.65 pruebas de proyecto; BDS1.26.60.6 con184 registros y23 comprobaciones de beta/inicio, cero errores y Quit correctly. Se verificaron saldo0, salud20, primera llegada y ausencia de repetición al reconectar. Las pruebas usaron una copia: el mundo oficial no se abrió en el cliente, no se importó una DB de laboratorio y no hay revisión visual ni FPS Android.

Informes locales outputs/beta-ready/client-installation.json, fresh-stage.json y native-fresh-0.8.1.json; respaldo backups/beta-normal-preinstall-20261203-230133. Artefacto completo en outputs/beta-ready/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA25636a46ed2119c9d7dd46e360f57873d91ec93a0b8b69a2a04ef61e417ba940687. Fuente Base0.6.27/LobbyBP1.2.4. No repetir el reinicio: la marca warland:beta_fresh_start_v1 impide borrar progreso nuevo. Publicar la rama actualiza la fuente disponible; main/Pages requieren integración y no equivalen a este despliegue local.

## Beta nueva en el mundo normal — 03/12/2026

La aclaración actual del usuario es «no es el server es el mundo normal» y «el mundo como si no se hubiera abierto nunca». Sustituye para esta entrega la instalación emparejada que requería cerrar 19152: preparar/instalar únicamente el mundo cliente, conservar el BDS encendido y sin cambios, y reportar la diferencia temporal de versiones.

Candidato completo 0.8.1: menú simplificado, título WARLAND 3 BETA y retirada de portales del End; añade primera llegada también para los nombres de pruebas y supervivencia inicial de los administradores en un mundo marcado como nuevo. El reinicio autorizado abarca jugadores, inventarios, saldos, misiones, equipos, parcelas y reloj de temporada; conserva el mapa construido, sus correcciones y registros de generación. No iniciar automáticamente la temporada. El mundo se identificará como WARLAND 3 BETA.

Preparación y respaldo cerrados en outputs/beta-ready/client-backup.json. No copiar ninguna DB de laboratorio al oficial: aplicar y comprobar la delta exacta sobre su propia DB cerrada. Las cuentas de otros mundos y el servidor quedan intactos. Una vez instalado, registrar las pruebas y la instalación; esta sección por sí sola no acredita instalación.


## Preparado 0.8.0: WARLAND 3 BETA (03/12/2026)

Candidato sobre el instalado 0.7.8, todavía no instalado ni publicado. Se conserva el objeto WARLAND por elección del usuario; Misiones y Asegurar zona abren el menú simplificado. Misiones completadas aparece sobre Warcoins, como indicador sin clic de HUD. La llegada muestra WARLAND 3 BETA y se retiran títulos de entrada redundantes. Limpieza específica de portales, marcos y gateways del End, conservando grietas propias, Nether, terreno e inventarios ajenos a esos bloques.

61 pruebas del proyecto y 19 de parcelas aprobadas; BDS 1.26.60.6: 184 registros + 12 comprobaciones de beta y otra ejecución con 184 registros + 294 de llegada/El Pasado. Cero errores y cierre correcto de ambos laboratorios. Sin revisión visual del cliente ni FPS Android. El servidor vigente sigue encendido. El mundo normal ya tiene multijugador habilitado; el límite de dos del BDS de estudio no se traslada a él.

Ver [BETA-JUGABLE.md](docs/BETA-JUGABLE.md) para el alcance y las limitaciones. Instalación pendiente de nueva autorización expresa para interrumpir 19152, con Minecraft cerrado, respaldo por destino y paridad final. No iniciar temporada ni presentar el catálogo vacío de regalos como terminado. Artefactos e informes locales: outputs/beta-ready del proyecto principal. No reimportar DB de laboratorio.

## Instalado 0.7.8: espiral del lobby, Coloso y tormenta (27/11/2026)

Nueva autorización expresa del usuario: «Sí, ya guardé y cerré; instala y reinicia». Se detuvo solo el servidor 19152 con stop y Quit correctly, se respaldaron los dos mundos cerrados y Shared, y se instaló el completo 0.7.8. Un BP/RP, mismas UUID, 1.283 archivos iguales en oficial Movil 3-4 GB y servidor; DB, inventarios y progreso intactos. Servidor reabierto en 127.0.0.1:19152; los laboratorios anteriores no se tocaron. La autorización no habilita futuros reinicios por rutina.

La llegada original del lobby conserva la entrada por el centro de la espiral y añade un plano distante a mitad del descenso. El Pasado entra a pie en 380.5/63/-800.5, a 136 bloques de la salida: el jugador busca una guía blanca independiente, excluida de la película. El recuerdo intacto conserva su entrada anterior. Cruzar la guía devuelve al lobby con la llegada existente.

Coloso: reloj sincronizado warland:performance_time y controlador de espera/actuación; conserva las poses de la referencia, gesto de la mano y desaparición. Cámara lateral de tres cuartos para mostrar capa y mano. Tormenta: 104 trazos y 20 copos cercanos por ráfaga, cuatro ráfagas/s, caída de 6.5–9.5 bloques/s más viento lateral, vida corta y colisión. Máximo cuatro zonas compartidas y 2.768 partículas de tormenta vivas. No es una medición de FPS Android.

Validación: 58 pruebas de proyecto y BDS 1.26.60.6 con 184 comprobaciones de registros y 294 de recorrido/cámara/reloj/retorno; cero errores y Quit correctly. Cámara libre de bloques, línea de visión permite el vidrio de la abertura original. Sin revisión visual del cliente por orden del usuario: se comprobó el reloj y los recursos, no la imagen renderizada en Minecraft.

Informes locales outputs/past-feedback/preparation.json, installation.json y final-parity-0.7.8.json; respaldo backups/past-feedback-0.7.8-preinstall. Completo en outputs/past-feedback/WARLAND.mcaddon y exports/WARLAND.mcaddon, SHA256 01049a3a26c71a261dff424ca0806a59b2aee3282081aeeb7a4d0ee8ab81c54a. Fuente Base 0.6.25 / Lobby BP 1.2.2 / recursos 1.1.21. Publicación en rama/PR8; integración de main/Pages pendiente de revisión.

## Vigente instalado: completo0.7.7 (27/11/2026)

Un BP/RP actualizado con respaldo en oficial Movil3-4GB y servidor19152:1281 archivos iguales, DB/progreso intactos. Administración > El Pasado y llegadas, llegada diagonal, guía privada fuera de la película, cruce hacia lobby con animación y cámara del Coloso alineada detrás. Informes outputs/past-arrival/installation.json y final-parity-0.7.7.json. Servidor reabierto y debe seguir encendido; no repetir instalación/importación ni detener por rutina. Sin revisión visual por orden del usuario. Antecedentes de candidatos0.7.5/0.7.6 quedan sustituidos por este despliegue.

## Revision visual suspendida por el usuario (27/11/2026)

No controlar Minecraft ni realizar confirmaciones visuales en esta ronda: el usuario quiere seguir jugando. Continuar con pruebas automaticas y preparar el completo; no editar ni copiar su DB abierta. No reactivar revisiones de cliente por instrucciones anteriores.

## Revision vigente: trabajar en el oficial 3-4 GB (27/11/2026)

El usuario ordeno trabajar y revisar los cambios en WARLAND - Movil 3-4 GB - COPIA (Importado), porque no quiere depender de que un laboratorio este abierto. Esta orden autoriza integrar El Pasado y las correcciones preparadas en esa partida. Sustituye el requisito anterior de revision jugable exclusiva en laboratorio. Conservar respaldo cerrado y datos/progreso; las comprobaciones internas pueden usar stages desechables, sin trasladar al usuario a otro mundo. Mantener un solo addon y paridad con los archivos del servidor vigente; no detener servidores que el usuario dejo abiertos.

# WARLAND: instrucciones compartidas

Antes de toda tarea de juego o entrega, leer [docs/PACK-COMPLETO-Y-PARIDAD.md](docs/PACK-COMPLETO-Y-PARIDAD.md), decision expresa del 27/11. Todo cambio aprobado debe integrarse en el unico WARLAND.mcaddon (BP/RP unificados) y quedar igual por hashes/version/configuracion en el servidor vigente y el mundo Movil 3-4 GB. No instalar mods sueltos ni copiar DB entre destinos. No afirmar terminado en ambos si solo se probo o instalo en uno. Esta regla prevalece sobre despliegues historicos separados. Respetar la orden vigente de no detener el servidor local.

Leer `README.md`, `docs/ESTADO.md` y `baseline.json` antes de editar. Este repositorio contiene la base de paquetes REALMENTE instalados; el antiguo proyecto 0.4.2 no reproduce esta version y no debe desplegarse encima.

El colaborador trabaja en Linux instalado directamente, con Codex CLI desde la terminal; dispone de arranque dual Windows para pruebas visuales Bedrock. Usar `python3` y los lanzadores `.sh` en Linux. Iniciar `codex` desde la raiz del clon o `bash ABRIR-CODEX.sh`; no necesita pegar los chats del propietario. No ejecutar .cmd, PowerShell ni bedrock_server.exe bajo Linux.

Para una cuenta/equipo nuevo, leer `docs/INICIO-OTRA-CUENTA.md`. Verificar la identidad con `gh api user --jq .login` antes de publicar; cambiar la cuenta ChatGPT no cambia las credenciales GitHub de la terminal. No alterar la sesion del propietario ni copiarla al colaborador.

## Al empezar cada chat o retomar una tarea

1. Ejecutar `python tools/team.py sync`. Requiere Internet; el repositorio es publico por orden del propietario. Si hay cambios sin guardar en Git, conservarlos, revisarlos y hacer un commit en la rama de trabajo antes de sincronizar; NO reset, clean, stash automatico ni descartar cambios. Un conflicto debe resolverse conservando ambas funcionalidades.
2. Leer los cambios nuevos de `origin/main`, el estado y decisiones. No confiar solamente en la memoria de este chat. No decir que una tarea nueva ya esta hecha sin comprobar codigo/pruebas.
3. Usar una rama `codex/<tarea>` (`python tools/team.py begin <tarea>`), nunca trabajar directamente sobre main. Un worktree por tarea concurrente; cada uno tiene su propio laboratorio y debe configurar puertos distintos si se ejecutan simultaneamente.
4. Antes de probar o enviar propuesta volver a sincronizar. `prepare-lab`, `play` y `proposal` rechazan una rama que no contenga la ultima main consultada. Fallar si no se puede consultar el remoto; no afirmar que esta actualizada trabajando offline.

## Edicion y compatibilidad

- SOLO Minecraft Bedrock: cliente Windows y servidor BDS nativo Windows/Ubuntu. No Java Edition, Forge, Paper, Spigot ni Geyser. Combate tipo Java significa mecanicas implementadas EN Bedrock.
- Logica de packs: JavaScript y JSON. Utilidades: Python 3.10+ estandar, Git, GitHub CLI. Se puede usar TypeScript compilado a JS sin cambiar el contrato de los packs.
- En Linux, BDS fijado 1.26.60.6 de Minecraft oficial, SHA256 propio, x86_64; soporte oficial Ubuntu 22.04 LTS o posterior. No instalar Wine ni traducir el ejecutable Windows. En otra distribucion se puede editar/validar el codigo, pero no declarar validada su ejecucion nativa.
- Arranque dual: conservar clones y laboratorios .local separados en Linux y Windows. Publicar commits desde la rama y sincronizar antes de probar al cambiar de sistema. No montar particiones ni copiar credenciales o DB entre sistemas como sustituto de la sincronizacion. El BDS de Linux no permanece ejecutandose al arrancar Windows.
- Consultar `config/toolchain.json` y manifests; verificar versiones reales cliente/BDS/Script API. No actualizar versiones ni activar experimentos automaticamente. Excepcion Beta APIs existente de Base conservada, NO extenderla a otros packs.
- Los archivos de `packs/` son la fuente editable vigente. Mantener UUID de BP, orden/dependencias de packs y propiedades persistentes. Los nuevos packs necesitan UUID propios. Registrar decisiones en `docs/DECISIONES.md` y pruebas en la propuesta.
- Preservar Warcoins, equipos, protecciones, salud, seguros, HUD, combate, mapas, inventarios y temporizadores. Las misiones pagan automaticamente una sola vez, hasta 6 diarios ademas de 1 moneda/30 min. No iniciar temporada ni inventar decisiones pendientes.
- Umbral: materiales propios de su lista vigente permanentes; los demas se permiten durante 15 s. Agua se evapora, excepcion de lava conservada. No restaurar reglas antiguas.
- Solo pruebas en `.local/server/worlds/WARLAND_LAB`. Nunca editar el mundo oficial, Shared de Minecraft ni copiar una DB de laboratorio a produccion. No instalar paquetes mediante los antiguos generadores sin conservar todas las deltas actuales.
- `prepare-lab` hace copia y respalda el laboratorio antes de actualizar; el mapa nuevo sustituye SOLO esta copia de pruebas. Los cambios del mapa de laboratorio no se fusionan. Para proponer construcciones usar estructura/migracion especifica revisable.
- Detener BDS con `stop`, esperar `Quit correctly` antes de copiar. Para tomar snapshot oficial, Minecraft y BDS deben estar cerrados. No cerrar a la fuerza ni perder trabajo.
- No publicar puertos ni cambiar firewall/router. Servidor de pruebas en loopback, transporte nethernet, puerto 19152. Si el cliente pide confianza/permisos, los acepta la persona.
- Calidad Minecraft coherente x16 donde ya aplique; atlas no equivale a densidad. No confundir validacion automatica con revision visual del cliente. Revisar HUD y animaciones en Minecraft antes de afirmar que se ven bien.

## Entrega e integracion

- Ejecutar `python tools/team.py check` y `python -m unittest discover -s tests -v`; para cambios de juego, tambien prueba BDS/cliente apropiada. Actualizar ESTADO y DECISIONES sin borrar antecedentes.
- `proposal` crea un paquete de diferencias y contexto; no publica ni instala oficial. Enviar rama/PR tras autorizacion del usuario. Describir comportamiento, pruebas y limitaciones.
- El propietario revisa y aprueba integrar a main; instalar en oficial es una accion separada que requiere su orden. El repositorio por si solo no modifica Minecraft. Main tiene proteccion remota: check, una revision y CODEOWNERS; el propietario puede omitirla como administrador. No presentar hooks locales como barrera de seguridad.
- Nunca commitear DB, mundos, binarios, backups, credenciales, tokens, chats personales ni adjuntos originales. El usuario hizo PUBLICO este repositorio y sus Releases el 08/11/2026; los mundos publicados se pueden descargar sin invitacion. No copiar sesiones/cuentas ChatGPT de otra persona ni publicar otros archivos personales.
- Toda incorporacion oficial debe reflejarse en el catalogo. `check`, `sync`, `capture-installed` y `publish-world` regeneran `catalogo/data.js` y su inventario desde TODOS los archivos de packs. Agregar tambien una descripcion clara en `catalogo/editorial.json` cuando cambie una mecanica o se incorpore una criatura; no mantener una lista manual de recursos. Comprobar la ficha y, si hay modelos, su vista 3D.
- Las explicaciones jugables estan en `catalogo/guias.json`: mantener funcionamiento, limites, estado y palabras de busqueda al cambiar una mecanica. Un inventario de archivos no sustituye su explicacion. La cronologia visual se extrae de la politica del lobby; las fases de temporada y propuestas de misiones no se presentan como eventos diarios terminados.
- El atlas publico https://dona12p4.github.io/warland-bedrock-equipo/ se reconstruye al publicar main. Tras instalar una delta oficial, capturar sus packs, revisar, probar y publicar la revision; no terminar una instalacion dejando el catalogo en una base antigua. Si falta autorizacion para publicar, dejar constancia concreta. No monitorizar ni copiar una DB abierta.
- Un inicio de sesion no ejecuta este proyecto automaticamente: abrir esta carpeta en Codex y seguir estas instrucciones. Las tareas locales necesitan el computador encendido. No inventar sincronizacion permanente ni integracion automatica de todos los cambios sin publicar.
- Sin apagado, mensajes a terceros ni vigilancia por defecto. Solo ante orden vigente correspondiente.
