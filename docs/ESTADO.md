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

Ver [BETA-JUGABLE.md](BETA-JUGABLE.md) para el alcance y las limitaciones. Instalación pendiente de nueva autorización expresa para interrumpir 19152, con Minecraft cerrado, respaldo por destino y paridad final. No iniciar temporada ni presentar el catálogo vacío de regalos como terminado. Artefactos e informes locales: outputs/beta-ready del proyecto principal. No reimportar DB de laboratorio.

## Instalado 0.7.8: espiral del lobby, Coloso y tormenta (27/11/2026)

Nueva autorización expresa del usuario: «Sí, ya guardé y cerré; instala y reinicia». Se detuvo solo el servidor 19152 con stop y Quit correctly, se respaldaron los dos mundos cerrados y Shared, y se instaló el completo 0.7.8. Un BP/RP, mismas UUID, 1.283 archivos iguales en oficial Movil 3-4 GB y servidor; DB, inventarios y progreso intactos. Servidor reabierto en 127.0.0.1:19152; los laboratorios anteriores no se tocaron. La autorización no habilita futuros reinicios por rutina.

La llegada original del lobby conserva la entrada por el centro de la espiral y añade un plano distante a mitad del descenso. El Pasado entra a pie en 380.5/63/-800.5, a 136 bloques de la salida: el jugador busca una guía blanca independiente, excluida de la película. El recuerdo intacto conserva su entrada anterior. Cruzar la guía devuelve al lobby con la llegada existente.

Coloso: reloj sincronizado warland:performance_time y controlador de espera/actuación; conserva las poses de la referencia, gesto de la mano y desaparición. Cámara lateral de tres cuartos para mostrar capa y mano. Tormenta: 104 trazos y 20 copos cercanos por ráfaga, cuatro ráfagas/s, caída de 6.5–9.5 bloques/s más viento lateral, vida corta y colisión. Máximo cuatro zonas compartidas y 2.768 partículas de tormenta vivas. No es una medición de FPS Android.

Validación: 58 pruebas de proyecto y BDS 1.26.60.6 con 184 comprobaciones de registros y 294 de recorrido/cámara/reloj/retorno; cero errores y Quit correctly. Cámara libre de bloques, línea de visión permite el vidrio de la abertura original. Sin revisión visual del cliente por orden del usuario: se comprobó el reloj y los recursos, no la imagen renderizada en Minecraft.

Informes locales outputs/past-feedback/preparation.json, installation.json y final-parity-0.7.8.json; respaldo backups/past-feedback-0.7.8-preinstall. Completo en outputs/past-feedback/WARLAND.mcaddon y exports/WARLAND.mcaddon, SHA256 01049a3a26c71a261dff424ca0806a59b2aee3282081aeeb7a4d0ee8ab81c54a. Fuente Base 0.6.25 / Lobby BP 1.2.2 / recursos 1.1.21. Publicación en rama/PR8; integración de main/Pages pendiente de revisión.

# Estado de partida de la colaboracion

## Instalado 0.7.7: Administración, llegada al lobby y Coloso (27/11/2026)

Por orden expresa «INSTALA TODO ESO», se cerró de forma segura únicamente el servidor19152, con Minecraft ya cerrado. Respaldo completo verificado y actualización de packs en oficial Movil3-4GB y servidor de proyecto: un BP/RP, 1.281 archivos iguales, mismas UUID/versiones y registro Shared. DB y todos los datos ajenos a packs intactos. Se reabrió19152 con el supervisor persistente; los dos servidores de estudio anteriores no se detuvieron. No volver a ejecutar una importación de dimensión.

Incluye Administración > El Pasado y llegadas (también Pruebas de la beta): entrar con llegada diagonal o sin ella, película del Coloso, recuerdo intacto, volver a entrada/origen y salida al lobby con animación. La luz sigue excluida de la película. Cámara final alineada detrás de la capa a menos de8grados del eje trasero; yaw180 y gesto conservados.

Validación:56 pruebas del proyecto; BDS1.26.60.6 con184 registros y218 comprobaciones de menú/llegada/cámara/retorno, cero errores y Quit correctly. En el destino se verificó la paridad de archivos y la carga del servidor. Sin revisión visual por orden del usuario: la prueba del plano comprueba posición trasera y ausencia de bloques tapándolo, no el aspecto renderizado en cliente.

Informes locales outputs/past-arrival/installation.json y final-parity-0.7.7.json; respaldo backups/past-menu-0.7.7-preinstall. Artefacto completo outputs/past-arrival/WARLAND.mcaddon y exports/WARLAND.mcaddon, SHA2565662467b02ced20f7d7d10ab147b1ae0368d585ae279d8ffc0f89115b851064f. Mantener19152 encendido; esta ventana de instalación no autoriza futuros reinicios rutinarios.


## Candidato vigente: completo 0.7.6, cruce al lobby (27/11/2026)

La luz de salida de El Pasado ahora conduce al lobby y reproduce su llegada existente. Conserva el recorrido diagonal de entrada y la guía privada excluida de la película. Fuente Base 0.6.23 / Lobby BP 1.2.1; un solo BP/RP. Cama, inventario y modo previo conservados. La salida manual sigue permitiendo volver al origen.

Preparado, **no instalado**: usuario jugando y servidor19152 siempre encendido. La versión instalada continúa en 0.7.4; las secciones anteriores de 0.7.5 son antecedentes de preparación. No controlar Minecraft, reiniciar servidores ni copiar DB abierta.


## Instalado: completo 0.7.4 con El Pasado (27/11/2026)

Instalado con respaldo cerrado en el oficial Movil 3-4 GB y en los archivos del servidor de proyecto19152. Paridad verificada: un BP, un RP, mismas UUID/versiones y 1.275 archivos exactos; registro Shared actualizado. Cada destino conserva sus propios registros anteriores (24.084 oficial, 21.975 servidor); se añade la dimensión El Pasado con 15.680 registros de terreno y 1.147 chunks. Inventarios, saldos, progreso y terreno anterior conservados. No se copió una DB de laboratorio sobre ninguna partida.

Incluye los dos actos intacto/ruinas, luz de salida intensa, ceniza en tormenta, viento y accesos transitables, conservando biomas e Impostor0.3.3/Lobby1.2.0. 54 pruebas y 652 comprobaciones nativas previas pasaron; después de instalar se verificaron archivos y referencias en ambos destinos. No se hizo revisión visual por orden del usuario. Minecraft se reabrió por la persona después de completar la instalación.

La entrada guardada del servidor correcto es **WARLAND - Luz - LAB**, 127.0.0.1:19152. Ese servidor estaba detenido y se mantuvo así. Los procesos19160 (WARLAND I - Estudio local) y19178 (El Pasado - Dos actos) son laboratorios anteriores, no se actualizaron ni detuvieron. No modificar su DB para igualarlos. El cambio de nombre previsto no se aplicó porque Minecraft volvió a abrirse; no decir que la lista ya tiene otro nombre.

Informe local outputs/past-official-installation.json; paridad outputs/past-official-final-parity.json. Respaldo past-official-20261127T215100Z. WARLAND.mcaddon SHA256 5f2f5cdabc19daf1e861be20495342b06968a82544e292ffc36f7bd2cfef3bc9. Fuente/catálogo en codex/el-pasado; main y Pages requieren integración del propietario. No ejecutar otra vez el instalador de dimensión nueva: rechaza reemplazar un Pasado ya existente.

## Antecedente de preparación: luz de salida y tormenta de El Pasado (27/11/2026)

Completo 0.7.4 pendiente de instalar sobre el 0.7.3 vigente. Incluye la luz blanca intensa en la entrada principal, iluminación clásica nivel 15, retorno al origen por proximidad, ráfagas de ceniza y viento continuo solo en las ruinas. Preserva las partículas de biomas, Impostor 0.3.3, Lobby 1.2.0 y demás contenido integrado. Fuente y terreno se validan fuera de la partida abierta; el usuario pidió no controlar Minecraft ni hacer comprobaciones visuales para poder seguir jugando. No confundir preparación con instalación. La instalación sigue dirigida al oficial 3–4 GB y a los archivos del servidor vigente, con respaldo cerrado, conservación de progreso y paridad.

## Antecedente: completo 0.7.2 instalado en ambos destinos (27/11/2026)

La instalacion autorizada sustituyo las activaciones modulares por WARLAND Completo 0.7.2 (un BP y un RP) en el servidor de proyecto 19152 y el mundo oficial Movil 3-4 GB. Los 1081 archivos y las referencias coinciden por SHA-256 en ambos destinos. Incluye Lobby 1.2.0 y la correccion de huesos del Impostor 0.3.3. El candidato El Pasado permanece separado y no instalado. Los antecedentes de preparacion siguientes describen estados anteriores.

Se respaldaron ambos mundos completos antes de migrar sus propiedades: 1989 propiedades conservadas en el oficial y 2030 en el servidor. No se copio la DB de un destino al otro ni se reinicio terreno. Se retiraron 147 registros globales WARLAND duplicados a un respaldo externo. Se conserva una excepcion historica, WARLAND_MemoriaIII_BP, porque una copia de estudio depende de una variante distinta; no eliminarla ni sobrescribirla por inferencia. Addons ajenos intactos. Los servidores que ya estaban abiertos no se detuvieron; 19152 ya estaba cerrado al instalar.

Validacion: 183 comprobaciones nativas del completo 0.7.2, cero errores y Quit correctly, mas las pruebas de construccion, paridad y migracion indicadas abajo. En cliente Windows v26.65 se abrio el mundo oficial: lobby, HUD y saldo38 visibles; Impostor invocado con textura/nombre y desplazamiento observados. La vegetacion impidio revisar con claridad todos los ciclos de brazos, carrera y saltos: pendiente, tampoco probado en Android. Actor temporal retirado; jugador devuelto al lobby y supervivencia; Guardar y salir confirmado y cliente dejado en menu principal.

Informes locales fuera de Git: outputs/pack-consolidation/paired-installation.json y registration-retirement.json, respaldo paired-complete-20261127-024528. Artefacto WARLAND.mcaddon SHA-256 3d21a9f75f7a700834d7808786818a268cfda879057d974c6cfd2ad29a6dea80. Fuente modular y catalogo conservados; no ejecutar capture-installed antiguo sobre los dos packs fusionados ni prepare-lab para reinstalar 27 packs separados. Usar build_unified.py y audit_pack_parity.py; cualquier reinstalacion requiere migracion cerrada y verificacion en ambos destinos. Publicar una rama no significa que Pages/main ya esten actualizados.

## Antecedente: pack completo preparado, antes de instalar (27/11/2026)

Por orden expresa del usuario, toda entrega debe ser un unico `WARLAND.mcaddon` y quedar igual en el servidor vigente y el mundo Movil 3-4 GB. Leer `PACK-COMPLETO-Y-PARIDAD.md` antes de continuar. Se conservara la organizacion modular en fuente; el constructor `tools/build_unified.py` fusiona los 27 modulos de esta rama (incluye Impostor 0.3.2 y llegada Lobby 1.2.0 con vortice giratorio) en un BP y un RP, version 0.7.1. No usar el candidato 0.7.0 antiguo que carece de esta llegada.

Validacion de preparacion: 42 pruebas Python de la fuente existente, tres adicionales de colisiones/paridad/candidato alterado, cuatro JavaScript de conservacion de propiedades, catalogo de 1154 archivos y 183 comprobaciones nativas en un BDS desechable separado. BDS 1.26.60.6 cargo el conjunto sin errores y cerro con Quit correctly. Se preservo el proceso del servidor preexistente. Esto NO certifica aun migracion de los datos reales, revision visual en Minecraft ni Android. El addon tiene 1081 archivos; su ZIP contiene exactamente dos manifests y hashes verificados, ademas de iconos propios.

Auditoria de solo lectura: ni el servidor de referencia ni el mundo oficial estan todavia en este par unificado. Hay registros historicos referenciados por mundos de estudio; no retirarlos suprimiendo sus funciones ni borrar esos mundos por inferencia. El instalador historico `consolidate-warland-installation.py` tambien retira mundos y referencias ajenas a estos dos destinos; NO ejecutarlo para esta peticion. Preparar una migracion especifica con respaldo cerrado. El usuario ordeno conservar abierto el servidor local; se mantiene. Instalacion y limpieza pendientes de cerrar Minecraft y comprobar de nuevo rutas/dependencias. No publicado ni instalado.

## Candidato El Pasado, 27/11/2026 (no instalado)

Rama independiente con cinemática 3D nativa, ruinas recorribles protegidas, primer acto intacto de 27,5 segundos seguido de las ruinas, ceniza en el mundo, música continua hasta salir y recuperación de atascos. Base candidata 0.6.21 / HUD 1.1.19; la corrección Impostor 0.3.3 se incorporó a esta rama para evitar volver a la animación anterior. El mundo oficial tiene el completo 0.7.2 sin El Pasado: no inferir instalación por la presencia del código.

Ver [EL-PASADO.md](EL-PASADO.md) para comandos, recursos, límites y pruebas. El completo candidato 0.7.3 pasa 49 pruebas Python y 633 comprobaciones nativas, incluidas 62 rutas de salida físicas en ambas copias; falta la aprobación visual final y la entrega como addon completo idéntico en servidor y mundo 3–4 GB. El servidor vivo de otra tarea y la partida oficial no se modificaron desde esta rama.

## Incorporacion oficial 27/11/2026: El Impostor 0.3.2

Instalado en WARLAND - Movil 3-4 GB - COPIA (Importado) con respaldo completo verificado. Los 27 paquetes / 1138 archivos de esta fuente coinciden por SHA-256 con el oficial. Los 25 anteriores quedan intactos; solo se agregan BP/RP del Impostor y sus referencias. DB, terreno e inventarios sin cambios. Snapshot de noviembre 8 y copia offline conservados, no reimportarlos sobre progreso reciente.

El Impostor copia el nombre de un participante conectado y conserva la identidad. Usa Steve/Alex, pasea, corre con saltos e inspecciona cofres; pasivo, sin aparicion natural ni copia de skins personalizadas. Comandos y limites en [IMPOSTOR.md](IMPOSTOR.md) y en el atlas.

Validacion: 35 comprobaciones nativas con los 27 paquetes, incluidas cinco tras reinicio; cero errores y Quit correctly. 37 pruebas Python y seis JavaScript; ficha/modelo del atlas revisados en navegador. Cliente instalado 1.26.6501.0, BDS 1.26.60.6, Script API estable 2.10.0, sin nuevos experimentos. Revision visual en el cliente Minecraft y Android pendiente, separada de la prueba nativa.


Propuesta en revisión, 26/11/2026: Lobby BP/RP 1.2.0 incorpora una llegada de luz de 11,1 segundos para primera entrada y reaparición de emergencia en el lobby. Por corrección expresa del usuario, el vórtice luminoso blanco/dorado y los dos relámpagos están en la capa real de nubes del Overworld, centrados en Y194; la cámara empieza arriba y lejos, en Y216, y acompaña la luz hasta el spawn por la abertura del techo. El trueno sale de las nubes. Un viento grave crece hasta el inicio del descenso, al segundo 3. No hay destellos generales sobre el templo, cambios de clima ni rayos con daño. El jugador permanece oculto hasta el tick 188 y recupera el control al 222. Reconectar no repite la escena; inventario, punto personal y flujo del corazón se conservan.

Validación local de esta revisión: 38 pruebas Python, política JavaScript, catálogo y 162 comprobaciones nativas correctos; 25 packs/1135 archivos. La sonda nativa revisa cada dos ticks el recorrido de cámara y comprueba línea de visión de la luz, secuencia de rayos/truenos, controles, inventario, reaparición e interrupciones. Cero errores del servidor y cierre Quit correctly. Evidencia local en .local/arrival-review/native.json. Vórtice de dos espirales y 32 chispas; presupuesto finito total de 130 partículas por llegada. La versión anterior con nubes grises se observó desde arriba en cliente y completó tres vistas previas. El usuario pidió después un vórtice DE LUZ con viento grave creciente. La revisión visual posterior confirmó la luz en la capa de nubes y la reproducción completa, pero el usuario señaló que el remolino no giraba. Se corrigió la rotación dentro del movimiento paramétrico, pues ese componente anulaba el giro inicial; La revisión cargó en el cliente y completó dos vistas previas con recuperación de cámara y controles; se observó la espiral luminosa actualizada en la capa de nubes. Se repitieron las 38 pruebas y el catálogo; las 162 comprobaciones de lógica nativa son de la base anterior sin cambios de BP en esta corrección de RP. No se grabó video ni se certificó el audio desde las capturas. Laboratorio preparado para /warland:llegada; no se usó OBS. No instalada en oficial ni publicada. BDS fijado 1.26.60.6; Lobby conserva Script API 2.10.0.

Antecedentes comprobados en cliente Windows v26.65 (paquete 1.26.6501.0): la muerte sin punto personal volvió al lobby y reprodujo la llegada después del corazón; con punto personal válido reapareció allí sin cinemática. La prueba detectó al jugador visible demasiado pronto y el techo tapando la luz. Se corrigió la ocultación de cuerpo, cabeza y objetos, con restauración al interrumpir; el usuario probó y aprobó esa revisión. La versión siguiente de 7,9 segundos pasó 79 comprobaciones nativas, pero el usuario pidió trasladar los rayos a las nubes y añadir el vórtice: esa es la revisión vigente de 11,1 segundos descrita arriba. Los registros previos client-review-before-hide.log, client-before-hide.json y client-before-cloud-vortex.log conservan la evidencia histórica y no certifican la nueva composición visual.

## Antecedentes de la base inicial

Captura de paquetes instalados el 08/11/2026. Los 25 paquetes del mundo cliente y de la copia offline coinciden byte por byte. Base 0.6.20, Lobby BP 1.1.2 / RP 1.1.0, Dark BP 0.15.1, HUD 1.1.18. El inventario exacto se genera en baseline.json.

Se conservan los mobs, animaciones, sonido, comercio, Warcoins/Keep, equipos, misiones, salud, muerte global, Umbral, biomas, lobby y combate que ya estan en los paquetes. Este repositorio no certifica que toda mecanica este terminada: consultar historial y pruebas de cada cambio.

No incluye los archivos personales, chats ni todos los prototipos de modelos descartados. Incluye los modelos/animaciones/texturas que realmente usa la partida. Si una tarea requiere un prototipo no instalado, el propietario debe incorporarlo como propuesta separada.

La referencia historica tiene estados antiguos contradictorios: las decisiones posteriores y los paquetes actuales prevalecen. El antiguo package.json version 0.4.2 no se usa como constructor de esta base.

Cliente observado: 1.26.63.1. BDS existente fijado: 1.26.60.6. API estable 2.10.0; Base conserva excepcion 2.12.0-beta ya existente. No se activaron nuevos experimentos.

Preparacion Linux: el colaborador usa Linux nativo y Codex CLI, con arranque dual Windows disponible. Lanzadores .sh y ejecutable BDS Linux separados del .exe de Windows; misma version 1.26.60.6, mundo y packs. Descarga oficial Linux SHA256 cbbd5414fa6a310353ed1fc76a0ba691c3fd1ea852fd04bb76764ee4c1afdb98. La revision grafica en el computador del colaborador sigue pendiente; el laboratorio automatizado no la sustituye.

Actualizacion de entrega, 08/11/2026: TheDarkness6859 ya tiene permiso write (invitacion aceptada). PR 3 integro el soporte Linux, validado con 31 pruebas y BDS nativo Ubuntu 22.04 en GitHub Actions, cierre Quit correctly y cero errores detectados. Guia para otra cuenta en docs/INICIO-OTRA-CUENTA.md. La conexion del plugin GitHub en ChatGPT y las sesiones/herramientas del PC Linux se verifican por separado; no afirmar que se transfieren al cambiar de cuenta.

Snapshot vigente: `world-20261108-164424`, capturado del mundo oficial del cliente despues de que el propietario guardara y cerrara Minecraft. ZIP verificado completo, ahora publico por orden posterior del propietario; no se modifico la partida original. Consultar world-release.json para hash y commit exactos. La copia offline usada en el primer arranque de prueba no es la entrega del mapa actual.

GitHub: repositorio PUBLICO Dona12p4/warland-bedrock-equipo por orden posterior del 08/11/2026. Escritura invitada a TheDarkness6859; lectura y descargas sin invitacion. Main ahora tiene proteccion remota: check obligatorio, una revision y CODEOWNERS. El propietario conserva omision administrativa. No se cambio de plan. Ningun comando del kit instala sobre oficial.

Validacion inicial: 16 pruebas del flujo en Windows y CI de GitHub, validacion de 25 packs/1119 archivos; arranque BDS 1.26.60.6 y cierre Quit correctly, cero errores detectados. No equivale a revision visual en el computador del colaborador ni a una prueba de todas las mecanicas del juego.

Validacion de entrega: clon nuevo descargado de GitHub, 1119 hashes identicos a la captura instalada, BDS descargado de Minecraft oficial con SHA256 fijado y snapshot descargado de la Release privada. El laboratorio creado desde esas descargas arranco y cerro con Quit correctly, sin errores detectados. Se verificaron los 1135 archivos del mundo cliente original contra su snapshot: permanecen intactos. El kit inicial solo contiene el lanzador, bootstrap e instrucciones; no incluye sesiones ni credenciales. Invitacion pendiente de aceptacion al terminar la preparacion.


Atlas publico generado: https://dona12p4.github.io/warland-bedrock-equipo/. Incluye categorias y acceso individual a TODOS los archivos de packs, modelos 3D, clips numericos, texturas y audio. Datos regenerados al capturar/sincronizar/comprobar/publicar; GitHub Pages publica main automaticamente. El historial conserva estados antiguos, no sustituye los archivos actuales. Los prototipos no instalados no forman parte de la base oficial.

Validacion del atlas: 22 pruebas de catalogo y colaboracion en Windows; navegador de desarrollo con las 19 secciones, 14 modelos principales, metadatos de los 16 eventos de sonido y disposicion a 390 px sin desbordamiento. Revisadas capturas reales de portada y ficha 3D. No es una nueva prueba del cliente Minecraft ni de la logica del juego.

Atlas de mecanicas, 08/11/2026: acceso directo a Combate tipo Java, Creepers, Lobby, Dias y semanas y Seguridad. Las 15 fichas de sistemas tienen explicaciones, limites y referencias; siete creepers cuentan con ficha/modelo. La cronologia se lee de la politica instalada: siete estados manuales del lobby y dias 8â€“30 pendientes. Las misiones instaladas siguen siendo tiempo/hostiles/chunks; no confundirlas con la propuesta posterior de objetivos diarios mas dificiles. Los regalos del lobby siguen sin catalogo de recompensas. Ningun pack ni partida se modifica al ampliar este HTML.

## 27/11/2026: partículas ambientales integradas — completo 0.7.3

Instalado por orden del propietario en el oficial Movil 3-4 GB y en el servidor
de proyecto 19152, ambos previamente cerrados. Un unico WARLAND.mcaddon con
un BP/RP, 1242 archivos identicos por hashes y referencias. Se preservan UUID,
DB, inventarios y todo el contenido 0.7.2. Los servidores de otros laboratorios
quedaron abiertos; no se envio stop a ninguno de ellos.

85 efectos de MrsTrader, prioridad en optimizar particulas: emisores finitos,
maximo seis recientes por jugador y 24 particulas por emisor, emision individual,
cache y trabajo escalonado. Sin cambios al Umbral, al terreno ni a los mobs.
Dos fragmentos sin textura y una cascada a un efecto ausente del original quedan
fuera. RP adicional de 321907 bytes. Detalles en PARTICULAS-BIOMAS.md.

Pruebas: 47 del proyecto, 183 registros nativos y ocho verificaciones de
particulas con jugador simulado; cero errores, Quit correctly. La primera
sonda esperaba el cambio de lluvia demasiado pronto y se corrigio su espera;
la segunda encontro otro laboratorio reiniciado por un proceso ajeno durante
la prueba. La corrida final paso tambien la conservacion de todos los PID.
Revision visual posterior en el cliente Windows v26.65: luciernagas luminosas
invocadas para revisar textura y hojas verdes pixeladas apareciendo naturalmente
en el bosque del oficial. Sin texturas faltantes en esas muestras; densidad baja.
Jugador devuelto al lobby y Supervivencia, con salud, saldo y hotbar conservados.
El mundo queda abierto; no se detuvieron servidores ni se tocaron packs durante
la revision. No es una revision de los 85 efectos ni una medicion FPS/Android.

Artefacto SHA256: 6fc887a93b423778a1d020a4f574aaffb7528fcc9f9ff82ff15d92093c13bc3c.
Informe privado outputs/biomes-particles/installation.json; respaldo verificado
backups/biomes-complete-20261127-1240. No repetir el instalador sobre la nueva base.
Fuente en codex/biomes-particulas; main/Pages sujetos a la revision del propietario.

Ampliacion visual del 27/11: cinco auroras base, nieve, arena, luciernagas del
Nether, polvo distorsionado y burbujas submarinas vistos dentro del cliente.
Algunas auroras son pequenas/lejanas. Aparicion natural de auroras, variantes
shorter, lluvia y todas las demas variantes no comprobadas siguen pendientes;
no inferir 85/85 ni rendimiento Android. Detalle y restauracion de jugador/hora
en PARTICULAS-BIOMAS.md. Esta ampliacion no modifica el artefacto 0.7.3.


## 27/11/2026: candidato 0.7.5, llegada de El Pasado y aislamiento de luces

Integra 0.7.4 (tormenta, viento y retorno por la entrada) y la nueva llegada diagonal con plano abierto. La luz movil y la guia fija son individuales: quedan excluidas de la pelicula incluso con otros visitantes. Conserva las tomas y luces propias del Coloso. Rama codex/pasado-llegada-esquinas. Instalacion oficial y servidor pendiente mientras Minecraft siga abierto; no se detuvieron servidores ni se tomo control del cliente. No confundir este candidato con la llegada del lobby, que conserva su comportamiento anterior.

Validacion de 0.7.5: 54 pruebas del proyecto y sonda BDS 1.26.60.6 con 184 registros mas 161 comprobaciones de la llegada (incluye muestreos de camara y visibilidad del recorrido). Jugador simulado: aterrizaje, permisos, inventario, spawn, cambio a pelicula y guia individual correctos; cero errores y Quit correctly. No es una comprobacion visual. El Pasado 0.7.4 ya fue instalado por la tarea paralela: esta delta requiere solo actualizar el addon con respaldo, nunca volver a importar terreno. Informe outputs/past-arrival/preparation.json.

Validación del candidato 0.7.6: 55 pruebas del proyecto y BDS 1.26.60.6 con 184 registros y 171 comprobaciones del recorrido. La prueba nativa cruza la luz con un jugador simulado, inicia la llegada real del lobby, termina sin repetición y conserva controles, inventario, cama y modo. Cero errores, cierre Quit correctly y servidores anteriores conservados. No es una revisión visual. Evidencia local: .local/past-lobby-native-0.7.6/native.json.
