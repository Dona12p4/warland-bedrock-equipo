## 08/12/2026 - Compatibilidad del menu con Minecraft 26.70

El usuario comunica que el palito no abre y `/warland:menu` resulta desconocido en WARLAND 3 BETA. Se comprueba Windows 1.26.7003.0; el BDS oficial 1.26.70.3 reproduce que 0.8.17 solicita la API beta retirada 2.12.0-beta y no puede crear contexto. La correccion 0.8.18 adapta la excepcion Beta existente de Base a 2.13.0-beta, con minimo 1.26.70. No activa otros experimentos ni actualiza el servidor persistente. Pruebas de carga y comando deben usar el motor que realmente tiene el cliente.

Se conserva el palito no comestible y se atiende BEFORE sin quitar cancelaciones de zonas protegidas. Se prueba el comando real y el uso como visitante de El Pasado; las pruebas anteriores solo atendian uso simulado en un Overworld libre. Ver docs/MENU-MINECRAFT-2670.md. La instalacion requiere respaldo cerrado y conserva datos; no hay control visual autorizado ni medicion Android.

## 06/12/2026: audio de llegada y variante de logo breve

El usuario confirmó Reverse durante la bajada y Movie impact al suelo. La segunda variante usa un logo breve sobre negro y conserva el descenso; no se extiende la cinemática para reproducir todo el Drama riser. Deep wind se guarda sin mezclar. Los recursos individuales se mantienen fuera de Git/Pages según la licencia de Mixkit. Entrega0.8.14 instalada solo en mundo normal y Shared, conservando0.8.13 y sin modificar19152. Ver LLEGADA-AUDIO-MIXKIT.md.

## 06/12/2026: encuentro en el puente, candidato en segundo plano

El usuario pide continuar sin controlar Minecraft mientras juega. La toma final intacta y su glitch se trasladan sobre la cueva; la aparición sigue dentro. Un Coloso en 298.5/64/-782.5 mira alrededor y requiere visión real durante 1.5 s antes de la toma de su desaparición. Solo completar esa toma habilita la salida. El recorrido se verifica en una copia cerrada; las ruinas conservan la cueva y los pasos secos. Preparación 0.8.13 en curso, NO instalada ni revisión visual del cliente. Coordinar textos y luz móvil con codex/textos-guia-pixel antes de preparar la entrega conjunta. No cerrar cliente ni servidor, no tocar DB oficial abierta ni volver a reiniciar progreso.

## 04/12/2026: entrada breve, contacto con agua y entrega coordinada

El usuario elige aparecer y tomar el control después del glitch del último plano intacto al destruido, sin incluir por ahora el Coloso. Pide más ceniza y radio, y que el agua devuelva al jugador solo al caer dentro. La espera de15 minutos solicitada se cumplió antes de coordinar la instalación conjunta0.8.9; se preservaron las actualizaciones simultáneas de creativo y reproducción del Coloso. El archivo completo queda accesible para administradores. No reiniciar progreso ni detener19152.

## Vigente: Coloso nativo de la referencia 0.8.6 (04/12/2026)

Instalado con respaldo cerrado en el mundo normal **WARLAND 3 BETA** y Shared. Un BP/RP, mismas UUID y 1.354 archivos exactos. Incorpora y conserva la máquina de garra, sus seis peluches y el audio del corazón de 0.8.5, además de primera aventura, orillas protegidas, ceniza y textos anteriores. El servidor19152 permanece encendido en0.7.8; no se modificó ni reinició. No afirmar paridad con él ni reiniciar jugadores.

El plano final usa el actor 3D aprobado en Movimiento-Coloso: 56 huesos, 1.699 cubos y canales de movimiento/dedos de la referencia. Cierre brusco de la mano en cuatro fotogramas desde14,4s de la toma y desaparición a14,533333s; inicio del plano44,566667s y TP global59,1s. Cámara fuente y reloj compartido con interpolación del cliente. Se oculta al actor al emitir500 partículas desligadas de diez partes del cuerpo, conservándolo un segundo invisible antes de retirarlo. Se retiran379 PNG superpuestos y el reproductor del HUD, unos44,8MiB. Iluminación/partículas adaptadas al motor de Bedrock, no prometer identidad visual universal con el render externo.

Validación:74 pruebas de proyecto. BDS1.26.60.6: regresión184 registros+304 comprobaciones de recorrido/cámara/reloj/retirada; los archivos de esa prueba son idénticos en el final. Paquete final con garra:204 registros+25 comprobaciones de la máquina y204+30 de primera aventura/multijugador/recuperación. Cero errores y Quit correctly. Simulación del reloj a24/30/60/120FPS; no es una medición Android. Sin revisión visual de Minecraft, respetando la orden del usuario.

DB sin abrir y TODOS los archivos ajenos a packs/referencias idénticos al respaldo `backups/coloso-motion-preinstall-20261204-0040`. Informe `outputs/coloso-motion-native/installation.json`, recursos y comprobación de preservación en `resource-validation.json`, pruebas nativas junto a ellos. Comando administrador `/warland:cinematica`; salir `/warland:cinematica_salir`. No reejecutar la migración ni el instalador sobre esta versión.

Fuente `.runtime/coloso-motion-native`, rama `codex/coloso-movimiento-nativo`, Base0.6.32/UmbralLoading1.1.27/Lobby1.2.5/Garra1.1.0. Guía `docs/COLOSO-MOVIMIENTO-NATIVO.md`. Completo en `outputs/coloso-motion-native/WARLAND.mcaddon` y `exports/WARLAND.mcaddon`, SHA256 50f3db8734a38376567d487aea5b13b9e74c104611f0b5ee7ef5ee9559164e88. Publicar la rama no equivale a integrar main/Pages.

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

# Decision vigente 27/11/2026

El propietario exige trabajar en el mundo oficial Movil 3-4 GB; autoriza integrar El Pasado para revisarlo alli. Conservar todas las mejoras ya instaladas, incluida Particulas de biomas 0.7.3, y respaldar antes de actualizar. No requiere otra aprobacion estetica en laboratorio antes de esta instalacion.

# Decisiones compartidas

- 2026-11-27, corrección posterior de El Pasado: el usuario elige primero todo intacto y después destruido. Sustituye los destellos breves. Siete tomas, cortes también sobre bajos suaves; actor de espaldas, cuerpo legible y luz en la mano. Añadir salidas físicas del río en las dos copias y comprobarlas en BDS. Completo 0.7.3 candidato, sin instalar en los dos destinos hasta revisión final.

- 2026-11-27, El Pasado: sustituir la película pixelada por una cinemática nativa sobre una copia acotada de WARLAND I. Ruinas recorribles ahora; intacto como vista administrativa para una futura apertura. Conservar perspectiva/cortes, tres destellos de 0,3 s, ceniza solo en ruinas y TP a 59,1 s. Música de fondo hasta salir, con sonoridad similar al Umbral; luz guía pendiente. Añadir recuperación conservadora de atascos sin modificar partidas originales.
- 2026-11-27, revisión de esta rama: «los dos mundos» se refiere al servidor vigente y al oficial Movil 3–4 GB, no a las variantes intacta/destruida. Verificar ambos y el Impostor. La entrega vigente exige un addon completo BP/RP y paridad por hashes; no volver a instalar módulos independientes. El código preparado en esta rama no acredita instalación ni revisión visual en esos destinos.

- 2026-11-27: por orden de instalar del propietario, incorporar El Impostor 0.3.2 en el oficial de 3-4 GB. Conservar los 25 paquetes previos, UUID, orden, datos e inventarios; agregar BP/RP independientes (27 paquetes). No incluir propuestas del lobby ni la fusion experimental de paquetes de otras ramas. Pasivo y sin aparicion natural; Steve/Alex como alternativa autorizada a las skins personales. Publicar la fuente y ficha del atlas con las limitaciones reales.

- 2026-11-26: llegada de luz en el lobby, únicamente en la primera entrada al mundo y al morir cuando Bedrock devuelve al jugador al lobby por no tener otro spawn válido. No repetirla al reconectar ni trasladar a jugadores desde camas válidas. El usuario confirmó «Solo la primera entrada».
- Propuesta Lobby BP/RP 1.2.0: secuencia de 110 ticks, luz descendente y revelado del jugador real. La cámara empieza después del flujo del corazón; no modifica modo, inventario ni punto de reaparición. Mantener API estable 2.10.0 y las protecciones existentes. El comando de revisión /warland:llegada es solo para los administradores dentro de la luz.
- 2026-11-26, corrección visual: el jugador no debe verse antes de que baje la luz. Ocultar cuerpo, cabeza y objetos durante los primeros 76 ticks y restaurarlos con el revelado o al interrumpir. La cámara inicial mira por la abertura central del techo. Conservar el jugador real, su equipo y su inventario; no sustituirlo por un actor.
- 2026-11-26, ajuste posterior solicitado: empezar desde lejos y mostrar/escuchar truenos antes del descenso. La secuencia pasa a 158 ticks (7,9 s), con plano general a 26 bloques, dos relámpagos cosméticos y sonidos vanilla de trueno. El descenso empieza en el tick 48 y el jugador se revela en el 124. Un destello breve enlaza con el encuadre de la abertura; no atravesar el techo con la cámara. Sin entidades de rayo, lluvia global, fuego ni daño. Presupuesto: 96 partículas por secuencia completa.
- 2026-11-26, aclaración vigente: «DESDE LA CAPA DE LAS NUBES». El vórtice y los relámpagos horizontales se sitúan en Y194, dentro de la capa vanilla Y192–196 (nota oficial Bedrock 1.17.40: https://feedback.minecraft.net/hc/en-us/articles/4411311573133-Minecraft-1-17-40-Bedrock). Altura absoluta, independiente del spawn. La cámara empieza en Y216, gira hacia el ojo y acompaña la luz desde las nubes hasta el lobby, pasando por su abertura central. Se retira el corte y destello del prólogo anterior. Dos capas de nube giratorias, dos rayos dentro de ellas y sonido posicional desde arriba; emisores dirigidos al jugador para la cámara distante. Duración 222 ticks (11,1 s), descenso 60–160, revelado 188. Presupuesto finito de 132 partículas; conserva recuperación y equipo.
- La instalación y publicación de esta propuesta no están hechas. La prueba se limita al laboratorio local; no modifica el servidor del compañero. GameTest solo se usa en una sonda temporal retirada al cerrar BDS, nunca en la dependencia del pack entregable.


- 2026-11-08: preparar colaboracion con otra persona/cuenta. Cada tarea se prueba aparte. El propietario decide que pasa a oficial.
- Version oficial: WARLAND - Movil 3-4 GB - COPIA. Partida y progreso publicados como snapshots separados del codigo. Nunca sincronizar carpetas LevelDB en uso ni fusionar dos partidas.
- Los paquetes instalados son la base inicial: Base 0.6.20 (incluye lobby posterior), Dark BP 0.15.1, HUD 1.1.18. El inventario exacto esta en baseline.json.
- Mantener el servidor BDS 1.26.60.6 existente y las API actuales. Cliente observado 1.26.63.1; no actualizar BDS automaticamente. Prueba visual en el PC del colaborador pendiente.
- Bootstrap instala herramientas faltantes mediante winget solo cuando se ejecuta voluntariamente; no copia autenticaciones. GitHub y ChatGPT se autentican por persona.
- 2026-11-08, decision posterior: el propietario solicita hacer publico el repositorio al fallar la invitacion. Quedan publicos el codigo, los recursos existentes y las Releases; la invitacion sigue siendo necesaria para conceder escritura. Esto no altera la titularidad/licencias de recursos de terceros.
- Atlas generado desde los paquetes completos, con categorias, buscador, modelos 3D, clips numericos, texturas, audio y archivos originales. La cobertura se verifica automaticamente; el visor no emula la IA ni todo Molang de Bedrock. GitHub Pages se reconstruye con main; el lanzador local sincroniza y genera al abrir.
- Despues de instalar una incorporacion oficial autorizada, capturar/publicar sus packs y actualizar las descripciones afectadas; el catalogo queda como parte de la entrega. No copiar mundos abiertos ni confundir una captura publicada con observacion en vivo.
- 2026-11-08, aclaracion: el colaborador usa Linux instalado directamente y Codex desde terminal; tiene arranque dual Windows. Preparadores .sh, BDS Linux x86_64 fijado en 1.26.60.6 con SHA256 propio y mismas API/paquetes. Codex se inicia en la raiz del clon para leer el contexto. Clones/laboratorios independientes por sistema; Windows se conserva para pruebas visuales del cliente Bedrock.
- 2026-11-08, preparacion de la segunda cuenta en el mismo PC: conservar el contexto portable en GitHub y comprobar por separado la cuenta ChatGPT, la identidad GitHub y el equipo de ejecucion. No copiar autenticaciones ni modificar las credenciales del propietario. TheDarkness6859 ya tiene escritura; guia de inicio en docs/INICIO-OTRA-CUENTA.md.

- 2026-11-26, corrección posterior: el vórtice será DE LUZ en la capa de nubes, no de masas grises. Dos espirales blancas/doradas y 32 chispas giratorias sustituyen las nubes anteriores (130 partículas totales). Viento grave original de 5,8 s, con crescendo y máximo coincidente con el descenso al segundo 3; una reproducción por llegada, solo para ese jugador, cancelada al recuperar la escena. No se cambia el volumen del equipo. Conserva Y194, rayos arriba y recorrido de cámara.

- 2026-11-26, giro del vórtice: corregida la rotación anulada al combinar particle_initial_spin con particle_motion_parametric. Ahora rotation depende de particle_age en el propio movimiento paramétrico, con velocidad inicial de 72–84 grados/s y aceleración suave. Altura Y194, luz, viento, partículas y duración conservados. Referencia: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particlecomponents/minecraftparticle_motion_parametric .
# 27/11/2026: complemento unico y paridad obligatoria

El propietario exige integrar cada cambio en el pack completo, reinstalar el completo cuando haga falta y aplicar la misma version al servidor vigente y al mundo Movil 3-4 GB. No volver a instalar mods sueltos. La referencia obligatoria es [PACK-COMPLETO-Y-PARIDAD.md](PACK-COMPLETO-Y-PARIDAD.md). La igualdad se verifica por UUID/version, hashes y configuracion; no autoriza sustituir DB ni progreso de una partida por otra. Los antiguos mundos de estudio conservan sus datos y funciones; revisar dependencias antes de retirar registros de Minecraft. Se respeta la orden de no cerrar el servidor local.

El constructor completo 0.7.1 conserva las fuentes de la rama actual, incluido Lobby 1.2.0 e Impostor 0.3.2. Se rechaza usar el viejo candidato unificado 0.7.0 como fuente porque omitiria la llegada de luz. La paridad se audita con `tools/audit_pack_parity.py`; una prueba o un paquete generado no equivalen a instalacion en ambos destinos.


- 27/11/2026: incorporar Biomes-Particles al oficial, integrado en el pack completo, con prioridad en optimizar las particulas. Se entregan Overworld/Nether con recursos de MrsTrader, limites por jugador y sin alterar el Umbral. Unico WARLAND.mcaddon 0.7.3, mismo BP/RP en servidor y oficial. No detener servidores abiertos.


## 27/11/2026: luz fuerte, ceniza y viento en El Pasado

El usuario pide una luz muy potente en la entrada de WARLAND que guíe el regreso, ceniza como tormenta de arena y sonido de viento. Se conserva intacto y limpio el primer acto de la cinemática. El retorno usa el origen individual guardado y no se activa durante cámaras ni sobre la llegada. Orden adicional: no hacer confirmaciones visuales ni tomar el cliente; el usuario sigue jugando. Preparar y probar automáticamente sin modificar la DB abierta. Instalación oficial y paridad quedan pendientes del cierre.


27/11/2026, orden posterior «instalalo»: completado el despliegue0.7.4 en ambos destinos con Minecraft cerrado. Paridad, respaldos y conservación de registros verificados. Sin revisión visual; los procesos de laboratorios abiertos se mantienen. El servidor vigente es19152, entrada guardada «WARLAND - Luz - LAB»; no confundirlo con19160/19178.


## 27/11/2026: llegada por las esquinas, sin luces guia en la pelicula

- La luz de llegada recorre El Pasado de esquina a esquina y termina en la entrada. Plano lateral distante a mitad del descenso. No modifica la ruta de la pelicula del Coloso.
- La luz de llegada y la columna de regreso no se muestran durante la cinematica. Emision individual para preservar esa exclusion en multijugador.
- El propietario pide continuar sin confirmaciones visuales ni tomar el control de Minecraft. No cerrar partidas o servidores; dejar la instalacion preparada si estan abiertos.

## 27/11/2026: cruzar la salida reproduce la llegada al lobby

- El usuario aclaró «que se reproduzca la animacion y aparezca en el libby»: es el comportamiento solicitado, no un error que deba eliminarse. La luz de salida de El Pasado lleva al lobby y reproduce su llegada existente. Sustituye el retorno al origen por proximidad de la revisión anterior.
- /warland:pasado_salir y el menú Volver conservan el regreso original como alternativa. La cama, inventario y modo previo se preservan. Se limpian el ambiente y el registro de viaje al aceptar el traslado.
- Completo candidato 0.7.6. Sigue pendiente de instalación por orden «Sigo jugando; dejarla preparada». Servidor 19152 siempre en línea: no detenerlo ni reiniciarlo, ni tomar el cliente para revisión visual.

## 27/11: controles de Administración y plano trasero del Coloso

Candidato completo 0.7.7, Base0.6.24. Administración muestra «El Pasado y llegadas» para los administradores autorizados; también aparece en Pruebas de la beta. Permite llegada diagonal, ruinas sin llegada, película, recuerdo intacto, retorno por la entrada, salida al lobby con animación y regreso al origen. Fuera de El Pasado permite visitar el lobby y probar su llegada dentro de la luz. La acción cierra el formulario; la primera entrada no duplica la llegada y la prueba permite repetirla desde las ruinas. Los jugadores sin permiso no reciben estos controles.

El Coloso ya usaba yaw180, pero el plano anterior estaba a unos 51 grados del eje trasero. Se alinea la cámara a menos de 8 grados detrás de la capa, más apartada para encuadrar el cuerpo. No se gira el modelo, no se cambia el gesto ni su luz en la mano. La prueba nativa revisa el espacio de cámara y la visibilidad del torso entre los bloques; no equivale a una revisión visual del cliente.

El usuario ordenó instalar el conjunto. La interrupción de instalación y reapertura de19152 quedan autorizadas para esta entrega; no cambia la orden de mantenerlo encendido después. No controlar Minecraft para una revisión estética.

- Instalación0.7.7 completada con respaldo cerrado y paridad en ambos destinos. Servidor19152 reabierto; no reactivar revisión visual ni detener los estudios19160/19178.


## 08/12/2026: continuidad cinematográfica y nivel del corazón

El usuario pide la misma música desde El Pasado hasta acabar la llegada, con salida gradual; suprime saltos involuntarios, incluido el inicio, pero conserva el glitch deliberado. Cuatro golpes cortos de glitch y trueno al aparecer dentro de la cueva. El Coloso espera respirando y con puños cerrados; no se cambia su actuación aprobada. Añade igualar la intensidad del corazón al tótem vanilla. Implementación en docs/CONTINUIDAD-EL-PASADO.md. Trabajo sin controlar el cliente, sin DB abierta ni servidor. Entrega completa 0.8.19, instalación solo con cierre y respaldo.

- Instalacion0.8.19 completada con respaldo cerrado:1.371archivos exactos,23no-pack identicos,DB sin abrir,servidor sin tocar. Export y auditoria final coinciden.
