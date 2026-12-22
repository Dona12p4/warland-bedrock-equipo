# WARLAND 3 · Aportes hasta la beta 0.8.127

**Corte del 22 de diciembre de 2026** · Dona12p4 y equipo · 36 fichas de sistemas y entregas

## Qué se compara

La rama principal partía de `bd4e97ec` y de la base jugable 0.8.106. La rama del autor partía de `98f985ac` con la 0.8.124. Esta revisión reproduce la partida instalada 0.8.127. Los sistemas que vienen de entregas anteriores figuran en el inventario de producto para conservar su historia. El listado de archivos modificados permite separar esa historia de lo que se añadirá al actualizar cada rama.

| Dentro de `packs/` | Archivos añadidos | Modificados | Retirados | Idénticos |
| --- | ---: | ---: | ---: | ---: |
| Frente a main 106 | 356 | 311 | 0 | 3.127 |
| Frente a autor 124 | 66 | 119 | 0 | 3.609 |

## Recorrido de entregas

| Corte | Qué llegó a la partida |
| --- | --- |
| Hasta la 106 | Base de juego, llegada, economía, equipos, Guía, Umbral, grutas, Observatorio, picos, rótulos, puertas y progresión. Esta parte ya figuraba en main. |
| 107 a 110 | Pantalla inicial, música, ajustes y repetición de letras e iconos. Primera integración del Observatorio revisado. |
| 111 a 115 | Fauna de cuevas, siluetas, revisión de ciudades del End en el Vacío, grito del Aullador, descubrimientos y guardianes. Las propuestas intermedias se combinaron en la 115. |
| 116 y 117 | Visibilidad, movimiento de guardianes, ajustes de combate y ojos del Coloso. |
| 118 a 120 | Trofeos y recetas de Forja, tienda y Observatorio, biomas de la Bitácora, recompensas, correcciones de transacciones, recorrido y avisos. |
| 121 a 124 | Se integraron las correcciones conjuntas, la marcha del Impostor, el atlas de 46 huevos y diez imágenes de viaje, los menús de zonas y el HUD. Punto de partida de la rama del autor. |
| 125 | Integración de Sports 1.10.52, Venue 0.1.186 y Warland UI de Dark. |
| 126 y cambios posteriores | Warland API 0.2.3, paleta de equipos, cuatro consumidores de UI y recursos de las nuevas criaturas presentes en el corte de 6.141 archivos. |
| 127 | En la entrega final entraron 18 archivos nuevos y 45 cambios del paquete consolidado. Se completaron recursos de cuatro criaturas, HUD e inventario, recuperación de viajes y validaciones de combate. Se conservaron las versiones activas de los módulos de Dark. |

## Cómo leer la comparación de autoría

La familia de origen identifica el módulo del que parte cada archivo. El diseño, construcción del mapa, arte, animación, pruebas, adaptación y mantenimiento se documentan en las fichas. Los nombres de carpeta y las coincidencias de código por sí solas no identifican al autor de cada línea. Las aportaciones de colaboración sobre código compartido siguen agrupadas.

| Familia de origen | Archivos del juego | JS medidos | Unidades léxicas JS |
| --- | ---: | ---: | ---: |
| Dona12p4, base e integración | 2.117 | 211 | 356.195 |
| Dark e integración | 1.363 | 289 | 382.519 |
| Complementos externos y adaptación | 314 | 5 | 3.800 |
| Total de fuente distribuible | 3.794 | 505 | 742.514 |

Esta tabla cuenta cada ruta del juego una vez. Se excluyen herramientas, copias compiladas, cuatro efectos preparados localmente y contenido de uso privado. El recuento de JS usa el analizador Acorn, omite comentarios, formato y diez tablas de datos o geometría. Una línea compactada puede contener una animación completa. Las cifras indican volumen de fuente y no permiten repartir el mérito, las horas o la dificultad por porcentaje.

En esta revisión, Warland API alojada en Cajero se separa del resto de ese módulo. La categoría WARLAND_Dark corresponde al Umbral, que ya existía en la base. No se debe calcular una supuesta pérdida o ganancia de trabajo personal restando estos totales de los del corte 124, que usaba otra clasificación.

| Paquetes de Dark | Total | Idénticos al origen | Misma ruta con adaptación | Sin par por ruta |
| --- | ---: | ---: | ---: | ---: |
| Sports | 369 | 346 | 20 | 3 |
| Venue | 896 | 781 | 69 | 46 |
| Máquina de garra | 84 | 62 | 14 | 8 |

Fuentes de contraste por ruta y contenido en [Sports y Venue](https://github.com/Dona12p4/warland-bedrock-equipo/commit/726ad115), [máquina de garra](https://github.com/Dona12p4/warland-bedrock-equipo/commit/e5ca7ad) y [Warland API](https://github.com/Dona12p4/warland-bedrock-equipo/commit/b1cdec0b). El código transpilado de la API se identifica por su módulo. Las modificaciones en una ruta importada quedan como trabajo mixto, incluso si son pequeñas.

## Validación y límites

- El ensayo de recompilación con los recursos locales dio el mismo SHA-256 del complemento instalado, `857dc02b3804f993e3ca7f348c6e8f3fdc0399ced3e6103d0998e0560561d573`. Coinciden los 3.800 archivos de entrada y los 6.159 de salida. Los cuatro sonidos restringidos se preparan en local y la pista privada permanece fuera del repositorio.
- El control de paquetes validó 37 módulos. La revisión de código pasó 569 pruebas Node y 187 pruebas Python con otras 3 omitidas. El ensayo Bedrock de instalación de la 127 registró 774 verificaciones comunes y 26 de menú con jugadores simulados. Falta verificación visual de este corte en cliente.
- La evaluación específica de movilidad de Venue de la instalación registró 19 fallos de 24 tanto antes como después de la actualización. Los casos de las propuestas externas de visibilidad y de cinco retratos animados tampoco representan la versión instalada. Siguen en revisión separada.
- Quedaron fuera los 41 cambios de Venue y los cinco retratos en revisión, los trabajos posteriores a 127, el mundo experimental de lore y los datos de jugadores. Las propuestas de Dark siguen en sus propias revisiones. El mapa de trabajo utiliza el día 1 original, con lobby y El Pasado. La partida personal no se distribuye.

## Inicio y narrativa

### 01 · Entrada inicial

Pantalla «Antes de empezar», opciones para iniciar o ajustar, entorno de espera y música de entrada. La elección y el punto de la historia se guardan por jugador.

**Revisión.** La vista previa de administración comprueba si hay otra cinemática activa. Se ajustó la prioridad de avisos y la restauración al volver a entrar.

[journey-notice.js](../packs/behavior_packs/WARLAND_BP/scripts/journey-notice.js) · [journey-loading.js](../packs/behavior_packs/WARLAND_BP/scripts/journey-loading.js) · [first-journey.js](../packs/behavior_packs/WARLAND_BP/scripts/first-journey.js)

### 02 · Recorrido de El Pasado

Plano de entrada, visita al estanque y casas, puerta, recorrido hasta la cueva, guía de luz y cámara. Hay controles independientes para música, ambiente y tormenta.

**Revisión.** Se revisaron tiempos de fundido, precarga, giro y empalme del recorrido. Se comprueba que el origen permita volver sin quedar dentro de bloques.

[past-intro-policy.js](../packs/behavior_packs/WARLAND_BP/scripts/past-intro-policy.js) · [past-lighting.js](../packs/behavior_packs/WARLAND_BP/scripts/past-lighting.js) · [past-music.js](../packs/behavior_packs/WARLAND_BP/scripts/past-music.js) · [past-travel.js](../packs/behavior_packs/WARLAND_BP/scripts/past-travel.js)

### 03 · El Coloso

El actor pasa de arrodillado a levantarse al acercarse a 50 bloques. Respira, observa y ejecuta la escena de la mano, con ojos rojos y efectos.

**Revisión.** La detección comprueba diagonales y caras de bloques. Las pruebas conservan los fotogramas de la toma y el punto de enlace con el reposo.

[past-coloso-rise.js](../packs/behavior_packs/WARLAND_BP/scripts/past-coloso-rise.js) · [past-encounter.js](../packs/behavior_packs/WARLAND_BP/scripts/past-encounter.js) · [past-palm-path.js](../packs/behavior_packs/WARLAND_BP/scripts/past-palm-path.js)

### 04 · Entrada en la luz

Paso por la luz, cambio de dimensión, llegada desde el cielo, logo y control de cámara y sonido.

**Revisión.** La transición oculta la carga con blanco. Se separaron el aviso de llegada, el recorrido y la muerte para evitar que se interrumpan.

[past-arrival.js](../packs/behavior_packs/WARLAND_BP/scripts/past-arrival.js) · [past-arrival-policy.js](../packs/behavior_packs/WARLAND_BP/scripts/past-arrival-policy.js) · [arrival-runtime.js](../packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-runtime.js)

### 05 · Faro y transformación del lobby

La Cuna cambia con el calendario. El cristal, los alrededores del faro y las etapas de las puertas tienen reglas propias.

**Revisión.** Se revisaron las coordenadas del cristal y el estado del lobby ya visitado. La futura escena de transferencia a la varita se prueba aparte.

[lobby-crystal.js](../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-crystal.js) · [lobby-timeline-runtime.js](../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-timeline-runtime.js) · [gate-stages.js](../packs/behavior_packs/WARLAND_Lobby_BP/scripts/gate-stages.js)

### 06 · Puertas y teletransporte

Portales con destino visible, salida aleatoria en un radio de 1.000 bloques, retorno y protecciones del lobby.

**Revisión.** Se comprueba el terreno de llegada, la recuperación de reservas de viaje y el regreso cuando el punto de origen ya está ocupado.

[lobby-gates.js](../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-gates.js) · [wild-portal.js](../packs/behavior_packs/WARLAND_BP/scripts/wild-portal.js) · [wild-destination.js](../packs/behavior_packs/WARLAND_BP/scripts/wild-destination.js) · [past-return.js](../packs/behavior_packs/WARLAND_Lobby_BP/scripts/past-return.js)

## Jugador e interfaz

### 07 · Bitácora

Acceso a misiones, parcelas, equipos, perfil, Guía y lobby desde un objeto de uso táctil. Navegación de listas y fichas por jugador.

**Revisión.** Se conserva la página de origen al regresar. Se ajustaron textos, áreas de pulsación y prioridades entre pantallas.

[bitacora.js](../packs/behavior_packs/WARLAND_BP/scripts/bitacora.js) · [inventory-menu.js](../packs/behavior_packs/WARLAND_BP/scripts/inventory-menu.js) · [menu-input.js](../packs/behavior_packs/WARLAND_BP/scripts/menu-input.js)

### 08 · Guía de criaturas y biomas

Fichas con imágenes, siluetas de lo que falta por descubrir, biomas, objetos y recetas. Enlaces entre materiales, actividades y progreso.

**Revisión.** Correcciones de retratos, recorte de nombres largos y siluetas con poco contraste. La prueba de visibilidad recorre 198 fichas.

[bitacora-guide.js](../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js) · [guide-links.js](../packs/behavior_packs/WARLAND_BP/scripts/guide-links.js) · [guide-recipes.js](../packs/behavior_packs/WARLAND_BP/scripts/guide-recipes.js) · [guide-visual.js](../packs/behavior_packs/WARLAND_BP/scripts/guide-visual.js)

### 09 · Exploración y Safari

Diez paisajes del mundo normal, cinco zonas del Umbral y tres grutas. Tras diez segundos continuos se acredita el bioma. Aviso visual y registro individual de descubrimientos.

**Revisión.** Se comprueban línea de visión, objetos sueltos y vida del observador. El Impostor puede recuperar un aviso perdido sin repetir el crédito.

[region-discovery.js](../packs/behavior_packs/WARLAND_BP/scripts/region-discovery.js) · [global-goals.js](../packs/behavior_packs/WARLAND_BP/scripts/global-goals.js) · [discovery-hud.js](../packs/behavior_packs/WARLAND_BP/scripts/discovery-hud.js)

### 10 · Misiones y calendario

Seguimiento personal de objetivos, premios y días de temporada. La misión de tiempo conectado incluye creativo. El administrador puede revisar la línea temporal.

**Revisión.** Se revisaron el contador, los avisos en cola y el estado del jugador tras reconexión. El calendario de la propuesta narrativa de dos meses sigue separado.

[season-days.js](../packs/behavior_packs/WARLAND_BP/scripts/season-days.js) · [season.js](../packs/behavior_packs/WARLAND_BP/scripts/season.js) · [rewards.js](../packs/behavior_packs/WARLAND_BP/scripts/rewards.js)

### 11 · Equipos y paleta

Creación, nombre, integrantes, invitaciones, gestión y chat. Se recuperó la selección de colores por palabra o letra con muestra previa.

**Revisión.** El teclado termina antes de abrir la paleta. Para comparar nombres se retira el formato y se normaliza el texto. La interfaz usa el registro de la API de Dark.

[team-style.js](../packs/behavior_packs/WARLAND_BP/scripts/team-style.js) · [team-chat.js](../packs/behavior_packs/WARLAND_BP/scripts/team-chat.js) · [inventory-menu.js](../packs/behavior_packs/WARLAND_BP/scripts/inventory-menu.js)

### 12 · Parcelas

Selector de terreno, confirmación, cancelación, protección y visualización de límites. Se administra el área del equipo junto con sus accesos.

**Revisión.** Se revisaron la limpieza del selector y la presentación de zonas para distinguir la unidad protegida de los chunks que la componen.

[territory-selector.js](../packs/behavior_packs/WARLAND_BP/scripts/territory-selector.js) · [territory-selection.js](../packs/behavior_packs/WARLAND_BP/scripts/territory-selection.js) · [actions.js](../packs/behavior_packs/WARLAND_BP/scripts/actions.js)

### 13 · Administración

Permisos, roles, herramientas de inspección de inventario y Ender, seguimiento de contenedores y controles de viaje y presentación.

**Revisión.** Se corrigieron asociaciones de huevos y objetos en el visor y se comprueba la vigencia de jugador y permisos al volver de una pantalla.

[operators.js](../packs/behavior_packs/WARLAND_BP/scripts/operators.js) · [admin-inspector.js](../packs/behavior_packs/WARLAND_BP/scripts/admin-inspector.js) · [container-audit.js](../packs/behavior_packs/WARLAND_BP/scripts/container-audit.js) · [past-admin-menu.js](../packs/behavior_packs/WARLAND_BP/scripts/past-admin-menu.js)

## Economía, combate y objetos

### 14 · Warcoins

Saldo, moneda física, recompensas y marcador de saldo. Hay un registro para persistir operaciones y comprobar su resultado.

**Revisión.** El cajero y el inventario distinguen ranuras, cantidades y confirmaciones. Se revisaron límites de pantalla y presentación de objetos con geometría propia.

[warcoins-sidebar.js](../packs/behavior_packs/WARLAND_BP/scripts/warcoins-sidebar.js) · [cajero-bank.js](../packs/behavior_packs/WARLAND_BP/scripts/cajero-bank.js) · [cajero-inventory-view.js](../packs/behavior_packs/WARLAND_BP/scripts/cajero-inventory-view.js) · [cash-core.js](../packs/behavior_packs/WARLAND_BP/scripts/warland3/cash-core.js)

### 15 · Tienda y salud

Puestos de venta, compra de seguro, recuperación de vida máxima, tótem y manzana dorada con confirmación. La tienda utiliza el saldo y las reglas de vida.

**Revisión.** Se revisaron la validez de las ofertas, las entregas y la separación entre seguro y corazones. El icono de manzana de recuperar corazón todavía está en esta beta.

[market.js](../packs/behavior_packs/WARLAND_BP/scripts/market.js) · [market-sales.js](../packs/behavior_packs/WARLAND_BP/scripts/market-sales.js) · [insurance.js](../packs/behavior_packs/WARLAND_BP/scripts/warland3/insurance.js) · [health.js](../packs/behavior_packs/WARLAND_BP/scripts/warland3/health.js)

### 16 · Muerte y combate

Secuencia al romperse el corazón, control de reaparición, PvP, señales de impacto y lógica de golpes y distancia.

**Revisión.** Se añadió cálculo de obstáculos en diagonales, control de golpes a través de sólidos y validación de la entidad tras reaparecer.

[heart-death.js](../packs/behavior_packs/WARLAND_BP/scripts/heart-death.js) · [java-combat-rules.js](../packs/behavior_packs/WARLAND_BP/scripts/java-combat-rules.js) · [java-combat-visuals.js](../packs/behavior_packs/WARLAND_BP/scripts/java-combat-visuals.js) · [mob-hit-guard.js](../packs/behavior_packs/WARLAND_BP/scripts/mob-hit-guard.js)

### 17 · Balance y Excel

Captura de actividad y combate, agregación de datos, estadísticas y construcción del informe para comparar armas, armaduras y criaturas.

**Revisión.** Los datos de partida se guardan aparte. La existencia del exportador no acredita que un Excel esté abierto o sincronizado en otro PC.

[combat-report.js](../packs/behavior_packs/WARLAND_BP/scripts/combat-report.js) · [report-journal.js](../packs/behavior_packs/WARLAND_BP/scripts/report-journal.js) · [combat-aggregate.mjs](../tools/reporting/combat-aggregate.mjs) · [warland_excel.py](../tools/reporting/warland_excel.py)

### 18 · Minería y armaduras

Raíz, Brasa, Eco y Corona. Materiales, vetas, recetas, piezas y poderes. Brasa se vincula al Nether, Eco a la zona del Warden del Umbral y Corona a las grutas.

**Revisión.** Para las tres forjas avanzadas se enlazan el trofeo del guardián y ocho bloques de nueve lingotes. Se revisaron desbloqueos y correspondencia de iconos.

[root-veins.js](../packs/behavior_packs/WARLAND_BP/scripts/root-veins.js) · [forge-veins.js](../packs/behavior_packs/WARLAND_BP/scripts/forge-veins.js) · [forge-metals.js](../packs/behavior_packs/WARLAND_BP/scripts/forge-metals.js) · [forge-runtime.js](../packs/behavior_packs/WARLAND_BP/scripts/forge-runtime.js)

### 19 · Herramientas y reliquias

Cuatro picos progresivos, habilidades para extraer materiales, remaches, objetos del Umbral y recetas consultables desde la Guía.

**Revisión.** Las condiciones de extracción y entrega se separan del desbloqueo de las fichas. El asta del Astado sirve para remaches.

[forge-powers.js](../packs/behavior_packs/WARLAND_BP/scripts/forge-powers.js) · [forge-powers-rules.js](../packs/behavior_packs/WARLAND_BP/scripts/forge-powers-rules.js) · [guardian-relics.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/guardian-relics.js) · [forge-drops.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/forge-drops.js)

### 20 · Alarma de redstone

Sirena con bloque, receta, recurso de fabricación y control de encendido. El sonido acompaña a la señal.

**Revisión.** Se trabajaron el tono, el bucle, el final de la muestra y la distancia de escucha. Queda por comprobar en altavoces de cada dispositivo.

[siren.js](../packs/behavior_packs/WARLAND_Lobby_BP/scripts/siren.js) · [guide-recipes.js](../packs/behavior_packs/WARLAND_BP/scripts/guide-recipes.js)

## El Umbral y la fauna

### 21 · Terreno y límites del Vacío

Relieve, biomas, cavernas y generación por zonas. Hay una capa de protección inferior y controles de integridad del terreno.

**Revisión.** Control de filtraciones de agua, carga por tramos y búsqueda de estructuras del End que aparecen tarde. La comprobación protege contenedores y se repite en revisitas.

[terrain.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/terrain.js) · [umbral-caverns.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-caverns.js) · [umbral-chunk-integrity.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-chunk-integrity.js) · [umbral-end-city.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-end-city.js)

### 22 · Luz, orientación y regreso

Visibilidad propia, ambiente, reglas de supervivencia, brújula y grieta de salida.

**Revisión.** Se revisaron recuperación de la visión al reaparecer, áreas reservadas, salida interrumpida y limpieza de cargas temporales.

[vision.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/vision.js) · [umbral-compass.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-compass.js) · [umbral-rift-return.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-rift-return.js) · [umbral-clear-sight.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-clear-sight.js)

### 23 · Población

Aparición por hábitat, cupos, reposición y comportamiento del Aullador. El arranque de un área vacía usa una cadencia propia.

**Revisión.** Se revisaron la espera inicial, la elección de objetivos del grito y la pérdida del rastro. El ajuste adicional del tiempo de salamandras está fuera de este corte.

[dark-population.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/dark-population.js) · [umbral-population-cadence.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-population-cadence.js) · [umbral-habitat-population.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-habitat-population.js) · [shriekers.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/shriekers.js)

### 24 · Grutas luminosas

Jardín de Esporas, Bóveda de Nácar y Pozas de Fulgor. Minerales, encuentros, criaturas, bloqueo de fichas e imágenes por zona.

**Revisión.** Se revisaron el apoyo de la vegetación, la separación de las grutas, el techo, la continuidad del terreno y el acceso por arriba.

[umbral-caverns.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/umbral-caverns.js) · [cave-life.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js) · [biome-features.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/biome-features.js)

### 25 · Fauna original

Candil, Pescador, Mordebrote, Regente, Cascajo, Sierpe y Voltaica. Hay modelos, estados, movimientos y ataques propios de cada especie.

**Revisión.** Se trabajaron el ocultamiento, las patas, el agarre y la liberación del Pescador. Los reportes recientes de agua y animaciones siguen abiertos.

[cave-life.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js) · [cave-impact.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-impact.js) · [regente-paths.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/regente-paths.js)

### 26 · Sapo Voltio

En las Pozas usa la lengua y una descarga que afecta a quienes están en el suelo. Las chispas anticipan el momento de saltar.

**Revisión.** La beta integra su comportamiento, modelo, animación, huevo, ficha y silueta. La caída y resistencia se revisan aparte.

[cave-life.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js) · [bitacora-guide.js](../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js)

### 27 · Trepabasalto

Permanece junto al basalto y reacciona al golpe con un proyectil que ralentiza. La cobertura de roca forma parte del encuentro.

**Revisión.** Se añadieron sus referencias de inventario, su ficha y el controlador para las poses y los ataques.

[cave-life.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js) · [bitacora-guide.js](../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js)

### 28 · Zancuda de las Pozas

Extiende el cuello y se impulsa en línea hacia el jugador con el pico. El jugador puede salir de la trayectoria.

**Revisión.** La integración conecta entidad, gestos, guía, huevo y silueta con el mismo identificador.

[cave-life.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js) · [bitacora-guide.js](../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js)

### 29 · Colmillo Falso

Se oculta arriba, ataca hacia abajo y desciende a perseguir al recibir un golpe.

**Revisión.** La adaptación de sus recursos está instalada. El atasco detectado al perseguir sobre agua requiere una revisión posterior.

[cave-life.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js) · [bitacora-guide.js](../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js)

### 30 · Guardianes y trofeos

Astado con dos resinas lúcidas, Quebramareas mediante esquirla de fulgor, Regente al intervenir en su entorno y Fundidor en el Nether.

**Revisión.** Se revisaron los disparadores, el camuflaje y las trayectorias. Siguen abiertos el equilibrio del Astado y el alcance de Quebramareas fuera del agua.

[guardianes.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/guardianes.js) · [guardian-math.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/guardian-math.js) · [fundidor.js](../packs/behavior_packs/WARLAND_Dark_BP/scripts/fundidor.js)

### 31 · Impostor y huevos

Identidad de señuelo, apariencia, observación y desplazamiento del Impostor. El atlas de huevos diferencia criaturas visualmente.

**Revisión.** La marcha toma en cuenta la velocidad y el movimiento sincronizado. El ataque al golpearlo o tras ocho segundos sigue separado de la 127.

[identity.js](../packs/behavior_packs/WARLAND_Impostor_BP/scripts/identity.js) · [movement.js](../packs/behavior_packs/WARLAND_Impostor_BP/scripts/movement.js) · [warland_eggs.py](../tools/warland_eggs.py)

### 32 · Otros encuentros

Apagavelas, Rastreador, Palpador, Sombra, Garganta Abierta y Creeper Térmico cuentan con paquetes propios. La selección de creepers externos tiene su integración aparte.

**Revisión.** Se separan orígenes y variantes para no contar una integración externa como criatura creada desde cero.

[apagavelas-safety-bridge.js](../packs/behavior_packs/WARLAND_BP/scripts/apagavelas-safety-bridge.js) · [thermal-safety-bridge.js](../packs/behavior_packs/WARLAND_BP/scripts/thermal-safety-bridge.js) · [selected-creeper-effects.js](../packs/behavior_packs/WARLAND_BP/scripts/selected-creeper-effects.js)

## Actividades e integración

### 33 · Observatorio y ocio

Construcción, acceso y regreso, Tres Joyas, ruleta, memoria y reflejos, con turnos por estación, costes y premios.

**Revisión.** Se revisaron las superficies de las máquinas, los cobros y el retorno. La beta aún incluye la máquina de garra. La revisión de pago en mano y ruleta es posterior.

[recreation.js](../packs/behavior_packs/WARLAND_BP/scripts/recreation.js) · [recreation-layout.js](../packs/behavior_packs/WARLAND_BP/scripts/recreation-layout.js) · [recreation-architecture.js](../packs/behavior_packs/WARLAND_BP/scripts/recreation-architecture.js)

### 34 · Sports y Venue

De TheDarkness6859. Deportes y campos, eventos, agenda, equipo y mecánicas de sus encuentros. En la beta se integran Sports 1.10.52 y Venue 0.1.186.

**Revisión.** Se mantienen sus identificadores y adaptaciones de convivencia. Las propuestas posteriores de movilidad y retratos se revisan por separado.

[EventSchedule.js](../packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/EventSchedule.js) · [Forge.js](../packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/Forge.js)

### 35 · API de interfaz

Warland API 0.2.3 de Dark. Cuatro consumidores conectados en esta compilación. Agenda, Cajero, demostración de la API y Equipos.

**Revisión.** El compilador valida el registro, evita la ruta duplicada de la paleta y reúne los formularios. El registro local y la paleta se distinguen de la API de origen.

[integrado.json](../tools/warland_api/registro/integrado.json) · [build_unified.py](../tools/build_unified.py)

### 36 · Complementos y distribución

Se integran efectos de biomas, Fireworks y Selected Creepers. Los 37 módulos se compilan en un BP y un RP con catálogo, pruebas y control de identificadores.

**Revisión.** Se contrastan huellas de fuente, recursos generados, dependencias, orden y estado del mapa. Se excluyen perfiles, respaldos, pistas privadas y cachés.

[build_unified.py](../tools/build_unified.py) · [team.py](../tools/team.py) · [catalog.py](../tools/catalog.py)

## Desglose del código y los recursos

| Familia | Archivos | Scripts medidos | Unidades JS | Variaciones desde 106 | Variaciones desde 124 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Apagavelas | 49 | 5 | 8.388 | 4 | 0 |
| Base | 214 | 110 | 197.181 | 59 | 22 |
| BiomesParticles | 229 | 3 | 2.430 | 0 | 0 |
| Cajero | 338 | 0 | 0 | 126 | 14 |
| ClawMachine | 84 | 1 | 2.508 | 18 | 0 |
| ColosoPasivo | 22 | 0 | 0 | 6 | 0 |
| Umbral (WARLAND_Dark) | 733 | 57 | 100.362 | 186 | 59 |
| Fireworks | 27 | 2 | 1.370 | 0 | 0 |
| GargantaAbierta | 33 | 3 | 6.695 | 6 | 0 |
| Impostor | 22 | 3 | 3.354 | 10 | 0 |
| Lobby | 417 | 16 | 24.830 | 14 | 2 |
| Palpador | 26 | 2 | 1.258 | 6 | 0 |
| Rastreador | 22 | 2 | 1.756 | 7 | 0 |
| SelectedCreepers | 58 | 0 | 0 | 16 | 0 |
| Shadow | 54 | 9 | 4.757 | 6 | 0 |
| Sports | 369 | 65 | 72.680 | 27 | 16 |
| Territory | 4 | 0 | 0 | 0 | 0 |
| Thermal | 41 | 4 | 7.614 | 6 | 0 |
| UmbralLoading | 142 | 0 | 0 | 18 | 1 |
| Venue | 896 | 211 | 296.225 | 138 | 57 |
| Warland API | 14 | 12 | 11.106 | 14 | 14 |
