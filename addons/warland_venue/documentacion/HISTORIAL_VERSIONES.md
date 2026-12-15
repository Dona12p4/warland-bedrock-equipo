# Venue · historial de versiones

**0.1.186 · Validada en juego (15/12).** [Emblema estable al acercarse](evidencias/0.1.186/README.md). Comentario del usuario sobre la 0.1.185: al acercarse el marcador se actualizaba raro. Elevación fija de 12° (antes 12° a 30°) y relevo de ancla sin fundido ni doble emblema (la ancla nueva nace visible y la vieja se retira de golpe). Las cifras de distancia no cambian. El usuario confirmó el 15/12 que el localizador funciona correctamente.

**0.1.185 · Por validar.** Instalada en el servidor de pruebas el 15/12 a las 02:49. [Emblema en el cielo](evidencias/0.1.185/README.md). Comentario del usuario sobre la 0.1.184 ([Video](evidencias/prueba%20localizacion.mp4)): el marcador queda fijo pero bajo en el horizonte y aparece de golpe. Vuelve a la ancla por jugador de la estrella de 0.1.181 con dirección al infinito en el cliente, sin recorte al borde (solo se dibuja dentro del cono de visión), alto en el cielo (12° a 30° sobre el horizonte hacia un punto 40 bloques sobre el objetivo), aparición y desaparición con fundido, y el emblema de cada coloso o evento con la distancia real. Retira la guía de partículas de 0.1.183 y 0.1.184 y actualiza el aviso del chat.

**0.1.184 · Por validar.** Instalada en el servidor de pruebas el 15/12 a las 02:16. [Guía anclada](evidencias/0.1.184/README.md). La marca lejana deja de seguir al jugador (comentario del usuario con el coloso a 600 bloques): a 160 bloques o menos queda fija sobre el objetivo real con tamaño proporcional a la distancia, y más lejos usa un ancla intermedia fija por jugador a unos 120 bloques que solo se renueva al llegar a 40 bloques, desviarse más de 25°, moverse el objetivo más de 16 bloques o quedar detrás. Las cifras siguen mostrando la distancia real.

**0.1.183 · Por validar.** Instalada en el servidor de pruebas el 15/12 a las 01:42. [Guía unificada de eventos](evidencias/0.1.183/README.md). Colosos, meteorito, herrero y grieta se guían con un punto con la distancia en bloques y un emblema propio (tres emblemas nuevos diseñados con Neon, Antigravity), visible mirando hacia el objetivo y oculto a unos 30 bloques; la estrella de la 0.1.182 se retira. Corrige además la Capa de Céfiro en vuelo creativo: la capa se pliega y no interfiere al volar ni durante el doble toque de Saltar (error reportado 15/12).

**0.1.182 · Por validar.** [Estrella fija y lluvia densa](evidencias/0.1.182/README.md). Adopta la versión del equipo (WARLAND 0.8.106): la estrella de eventos pasa a partículas de mundo con cono de visión y oclusión, el coloso solo ancla la estrella sobre el cuerpo y la lluvia radiante sube a 270 estelas. Retira la guía de búsqueda de colosos por decisión del usuario 14/12. Instalada en el servidor de pruebas el 14/12 a las 17:44.

**0.1.181 · Por validar.** [Cambios del equipo, lote 2](evidencias/0.1.181/README.md). Cambios del equipo (WARLAND 0.8.104, fork 0.1.173) portados: estrella de eventos, lluvia radiante, avisos, menú, primera ficha del Bestiario y ajustes de armaduras y Dagas. Incluye la 0.1.179 y la 0.1.180. Instalada el 14/12 a las 16:29 en modo autónomo autorizado por el usuario. Venue 0.1.181, Sports 1.10.52 y Experiencias 0.10.1 cargados junto a los 16 BP y 17 RP de WARLAND 0.8.104 del equipo; «Server started» sin errores propios (solo los dos errores de estructuras `warland:atlas_manantial` y `warland:atlas_palma` de WARLAND_BiomesParticles_BP, ajenos). Sin conflictos de alias de comandos. Respaldo `venue/integracion_servidor/respaldos/20261214_162921_39`. SHA `af99ebb12a099c3d8fa4629a4429b17583bc656f9735cf10748875d7636d78d0`.

**0.1.180 · Sin paquete (incluida en la 0.1.181).** [Cambios del equipo, lote 1](evidencias/0.1.180/README.md). Cambios del equipo (WARLAND 0.8.104, fork 0.1.173) portados: balance de Dagas y Báculo, End sin desplazamientos, comandos `warland:venue*`, HUD callado en El Pasado y guardas de rendimiento. Incluye la A3 de la 0.1.179.

**0.1.179 · Sin paquete (incluida en la 0.1.181).** [Recargas tras reconectar (A3)](evidencias/0.1.179/README.md). La barra vanilla se reconstruye con el tiempo restante.

**0.1.178 · Por validar.** [Capa sin remonte](evidencias/0.1.178/README.md). Planeador con ráfaga, picado y frenazo.

**0.1.177 · Rechazo de diseño (remonte retirado).** [Remonte que sube](evidencias/0.1.177/README.md). El remonte anula la caída del picado antes de empujar.

**0.1.176 · Falla parcial [ind].** [Frenazo visual y remonte](evidencias/0.1.176/README.md). El freno de mantenimiento deja de mostrar la pose de frenazo; el remonte usa la energía del picado.

**0.1.175 · Falla [ind].** [Animaciones R5 de la Capa](evidencias/0.1.175/README.md). Picado en flecha calculado en cliente, apertura rápida, frenazo en copa, remonte con batida y ráfaga más corta.

**0.1.174 · Por validar.** [Frenada, picado deliberado y ráfaga en creativo](evidencias/0.1.174/README.md).

**0.1.173 · Por validar.** [Planeo sin temblor y capa en creativo](evidencias/0.1.173/README.md). Sustentación con caída lenta vanilla e impulso solo horizontal; apertura automática en creativo al dejar de volar.

**0.1.172 · Por validar.** [Estabilidad y presentaciones tardías](evidencias/0.1.172/README.md). Permiso de operador reforzado, estado ilegible conservado con un solo aviso, diagnóstico de la Capa apagado por defecto y presentación propia para quien llega tarde sin segunda pausa.

**0.1.171 · Por validar.** [Despedida del Búho](evidencias/0.1.171/README.md). El vuelo R2 se activa en la entidad al concluir el aterrizaje y los pagos. La cámara es individual y el gesto es compartido. Se retiran la estatua y su espera.

**0.1.170 · Por validar.** [Presentaciones de los colosos](evidencias/0.1.170/README.md). Activación privada por propiedad sincronizada, pausa de ruta y giro al descubrirlos y recuperación de la pose de marcha. Se conservan audio, ataques y cajas de la 0.1.169.

**0.1.169 · Por validar.** [Entradas y despedidas](evidencias/0.1.169/README.md) de cuatro segundos por espectador para las cinco especies. Se añade una presentación aérea para el Búho. El emblema se separa del haz hacia la derecha del observador.

**0.1.168 · Por validar.** [El haz sigue al coloso](evidencias/0.1.168/README.md). Se retiran los puntos intermedios del terreno. La columna y el icono se apagan a 48 bloques y vuelven al superar 56. La flecha conserva el rumbo a distancia.

**0.1.167 · Por validar.** [Búsqueda, combate y ribera](evidencias/0.1.167/README.md). Haces anclados con emblema al mirar, pausa del desplazamiento durante las tomas, comprobación de objetivo al iniciar ataques y salida del agua con sonido ligado al avance del Crustáceo.

**0.1.166 · Por validar.** [La búsqueda de los cinco colosos](evidencias/0.1.166/README.md) cambia los recorridos completos y programados. Un encuentro común a distancia, indicaciones privadas sin coordenadas y cámaras al llegar y al retirarse. Se amplía la búsqueda de claros bajo vegetación y se sustituye la exigencia de un corredor recto por una salida inicial y marcha adaptativa.

**0.1.165 · Por validar.** [Picado con garras](evidencias/0.1.165/README.md). Radio horizontal de 4,2 bloques, antes 2,1. Conserva tolerancia vertical, daño, altura de suelta y escape lateral.

**0.1.164 · Por validar.** [Frenesí repetible](evidencias/0.1.164/README.md) desde fase I para encuentros nuevos. Agarre del Búho de 2,1 bloques, prioridad de contacto con el cuerpo visible y ajuste de resistencia por participación reciente. Los recorridos anteriores sin contador mantienen el frenesí de un solo uso.

**0.1.163 · Por validar.** [Colosos 2.0 oficial](evidencias/0.1.163/README.md) reúne las mejoras acumuladas hasta la 0.1.162 y retira los selectores de versión. Incluye el ajuste del Búho, frenesí ×2, desgaste, interacción con el terreno, Geoda excepcional, maestría y corrección de 49 coordenadas del Ciempiés. Los encuentros que ya estaban guardados conservan sus indicadores de combate.

**0.1.162 · Por validar.** [Corrección de Colosos 2.4](evidencias/0.1.162/README.md). Recupera las bibliotecas originales de la 0.1.160, separa los gestos del frenesí, adelanta el disparador a tres golpes y apaga los ojos rojos al terminar la secuencia. El Ciempiés puede abrir con la cola cuando falla el túnel y la presa está cerca.

**0.1.161 · Por validar.** [Colosos 2.4](docs/disenos/colosos_frenesi_y_ruptura.md) sucede a la 0.1.160. Introduce una respuesta a cinco golpes en fase II, una curación acotada y dos acciones. Los ojos se vuelven rojos hasta romper la guardia. La esquiva perfecta abre tres segundos de contraataque. Se conserva el combate 2.3 desde el menú de ensayos.

**0.1.160 · Por validar.** [Colosos 2.3](docs/disenos/colosos_2_3.md) sucede a la 0.1.159. Combina acciones según el movimiento del rival y la cobertura. Incorpora respuestas al combate cercano, cambios de música y efectos ligados a las criaturas, protección del cierre del duelo y pruebas prolongadas. [Estudio visual](previews/colosos_errantes/combate_05/README.md).

**0.1.159 · Por validar.** [Colosos y prueba](docs/feedback/colosos_0_1_159.md). Sucede a 0.1.158. Cambian aperturas, retirada, movimientos de combate y diagnóstico.

**0.1.158 · Por validar.** [Colosos 2.2](docs/disenos/colosos_2_2.md) · [Prueba única](docs/pruebas/colosos_0_1_158.md). Sucede a la 0.1.157. Incorpora perfiles de Geoda y Ciempiés, recuperación y flanqueo, memoria de fallos, nueva transición, remontada del Búho y diagnóstico opcional. Sin aumentar daño.

**0.1.157 · Por validar.** [Ensayo 2.0 de un minuto](docs/pruebas/colosos_0_1_157.md). Música individual en la zona de 100 bloques, cambio de tema en fase II, flanqueo y memoria de ataques de las cinco especies. Daño sin cambios. 0.1.156 quedó en laboratorio.

**0.1.155.** Diez clips, transición de 32 ticks, material de furia, cinco temas con dos arreglos, impacto según terreno y memoria de Geoda y Ciempiés. Respaldo 0.1.154.

**0.1.154.** Colosos 2.1. Se sustituye el círculo con daño automático por ataques de las criaturas. Perfiles de impacto en ensayos, presa del Búho y partículas nuevas. Respaldo 0.1.153.

**0.1.153.** En ensayos 2.0 se añaden título de fase, resistencia, marca fija y toma de retirada. Se agrupan sacudidas y se permite repetir Geoda. Salto en creativo vuelve a Minecraft. [Prueba](docs/pruebas/fase_ii_0_1_153.md).

**0.1.152.** Colosos 2.0 en ensayos, sonido por especie y fase, menos consultas en costa, trofeos decorativos R3, progreso individual y cooperativo, Agenda con tiempos, historial de seis inicios, guía de equipo y preferencias por jugador. [Guion de prueba](docs/pruebas/colosos_2_0_0_1_152.md).

**0.1.151.** Contacto directo de la roca, corrección de las trayectorias cortas ante paredes, ajuste de Salmuera y de los tres ataques del Crustáceo contra armadura. Se mantienen los límites sin equipo. [Cambios y prueba](docs/pruebas/combate_0_1_151.md).

**0.1.150.** El Gorila lanza una roca al arquero si la orilla impide el avance. Salmuera se adapta a las pendientes. Las tomas comparten control y ofrecen salida a los miembros. Se ajustan el tótem, los libros, los iconos, el Herrero y la barra de acción. [Cambios y prueba](docs/pruebas/experiencia_0_1_150.md).

**0.1.149.** Los colosos responden a agresores que quedaron fuera de su búsqueda corta y revisan ataques ante un desnivel marcado. [Cambios y prueba](docs/pruebas/respuesta_por_alcance_0_1_149.md).

**0.1.148.** El tótem usa su icono nativo de ítem en ambas manos. Los colosos revisan apoyo y recuperación en terreno irregular. [Cambios y prueba](docs/pruebas/totem_y_terreno_0_1_148.md).

**0.1.147.** Los colosos anticipan trayectorias consistentes al preparar ataques y comprueban cruces entre muestras durante el contacto. [Cambios, comparación y prueba](docs/pruebas/blancos_en_movimiento_0_1_147.md).

**0.1.146.** Poses del Tótem del Rugido Primordial por mano y cámara, revisión del ritmo de los colosos y conciliación del bambú durante el despeje del meteorito. [Cambios y prueba](docs/pruebas/agarre_y_combate_0_1_146.md).

**0.1.145.** Revisión de alcance y contacto de colosos, correcciones del Tótem del Rugido Primordial y reducción de consultas en combate, movilidad, meteorito y forja. [Cambios y prueba](docs/pruebas/revision_general_0_1_145.md).

**0.1.144.** Gorila R2, tres ataques y tótem R1 con recarga persistente, control de hostiles y apoyo a jugadores. [Funciones y prueba](docs/pruebas/gorila_totem_0_1_144.md).

**0.1.143.** El bestiario recibe objeto, encuadernación y receta propios. La agenda conserva el calendario de eventos. [Libros de Venue](docs/pruebas/libro_bestiario_0_1_143.md).

**0.1.142.** Cuatro notas de campo por descubrir, con dibujos del material y pistas de fabricación. [Notas del bestiario](docs/pruebas/notas_del_bestiario_0_1_142.md).

**0.1.141.** Cuatro fichas ilustradas de criaturas y botín. Menú de operador organizado por evento y programación. [Bestiario y menús](docs/pruebas/bestiario_y_menus_0_1_141.md).

**0.1.140.** La capa comunica el estado de vuelo por separado y aplica la postura al modelo en tercera persona. [Prueba de la vista](docs/pruebas/vista_cefiros_0_1_140.md).

**0.1.139.** La dirección se corrige gradualmente y la sustentación se regula de forma continua junto al límite de altura. [Ensayo de movimiento](docs/pruebas/movimiento_cefiros_0_1_139.md).

**0.1.138.** El atlas de Venue declara los cuatro niveles de detalle y el margen del atlas vanilla. [Revisión del vídeo](docs/pruebas/parpadeo_terreno_0_1_138.md).

**0.1.137.** Gancho de muda con 2031 puntos, Capa de los Céfiros con 592 y aterrizaje asistido sobre el bloque anclado. [Prueba de movilidad](docs/pruebas/movilidad_0_1_137.md).

**0.1.136.** Separación entre despegue y apertura de la capa. En vuelo, ambos brazos apuntan adelante y la cabeza del modelo se estabiliza. [Prueba de salto y postura](docs/pruebas/salto_y_postura_0_1_136.md).

**0.1.135.** Capa R4 con batida articulada, transición gradual según la mirada y balanceo del jugador en los virajes. [Vídeo y prueba](docs/pruebas/alas_del_buho_0_1_135.md).

**0.1.134.** Capa R3 con aleteo al remontar, postura progresiva del jugador y pérdida de altura durante el planeo. [Prueba de vuelo](docs/pruebas/vuelo_del_buho_0_1_134.md).

**0.1.133.** Vuelve la pieza propia del búho. Su planeo usa la velocidad del jugador y la inclinación de la mirada. [Prueba del planeo](docs/pruebas/capa_planeo_0_1_133.md).

**0.1.132.** Élitras del búho con las alas R2, una ráfaga por vuelo y acceso táctil al abrir. [Prueba del vuelo](docs/pruebas/alas_nativas_0_1_132.md).

**0.1.131.** Un solo botón controla planeo, impulsos y plegado de la capa. [Prueba de vuelo](docs/pruebas/planeo_por_toques_0_1_131.md).

**0.1.130.** Recupera las alas en creativo y diferencia el gesto de ráfaga del doble toque de vuelo. [Guion de vuelo](docs/pruebas/vuelo_creativo_0_1_129.md#01130--alas-en-creativo).

**0.1.129.** Reserva el doble salto creativo para el vuelo de Bedrock y añade una medición voluntaria del ascenso. [Prueba del ascenso](docs/pruebas/vuelo_creativo_0_1_129.md).

**0.1.128.** Incluye la 0.1.127 y corrige la atribución de los impactos de proyectiles que desaparecen al acertar. [Prueba del lote](docs/pruebas/capa_y_combate_del_buho_0_1_127.md#01128--respuesta-al-arco).

**0.1.127.** Corriente sostenida y Segunda ráfaga para la capa. El Picado comparte la potencia y el límite del Desplome de Geoda. La Andanada cuenta un impacto por jugador. [Guion del lote](docs/pruebas/capa_y_combate_del_buho_0_1_127.md).

**0.1.126.** Búho Áureo y Capa de los Céfiros. Recorridos de cumbres, tres ataques, botín por umbrales, confección en dos paños, planeo y ráfaga de 12 s. [Guion y evidencia](docs/pruebas/buho_y_capa_0_1_126.md).

**0.1.125.** Gira el gancho media vuelta sobre el punto de agarre en primera persona. [Prueba de orientación](docs/pruebas/gancho_libros_0_1_124.md#orientaci%C3%B3n-de-la-pinza--01125).

**0.1.124.** Gancho de 25 bloques, subida asistida a repisas y dos libros compatibles en el botín personal de las Grietas. [Gancho y libros](docs/pruebas/gancho_libros_0_1_124.md).

**0.1.123.** Corrige la pérdida de anclaje a distancias fraccionarias y retrasa la muda al 50 % de salud restante. [Prueba del gancho y la muda](docs/pruebas/gancho_y_muda_0_1_123.md).

**0.1.122.** Corrige la simetría de las patas y los ojos, la dirección del garfio, la inclinación del caparazón y el retorno de cámara. La roca temporal puede ocupar hasta cuatro bloques. [Prueba y evidencia](docs/pruebas/crustaceo_orilla_0_1_122.md).

**0.1.121.** Integra el crustáceo R3 y el gancho R4. Incluye cámara automática a 32 bloques durante el desembarco, anclaje en una roca de la orilla, apoyo de ocho patas, tres ataques, recompensa de muda y receta. [Uso y prueba](docs/pruebas/crustaceo_y_gancho_0_1_121.md).

**0.1.120.** La colocación de grietas usa la superficie física de Bedrock y comprueba inventarios en los dos volúmenes. El respaldo incluye el tramo ajustado en laderas. [Detalle y evidencia](docs/pruebas/grieta_terreno_0_1_120.md).

**0.1.119.** Terreno compartido con el meteorito, ajuste reversible de un bloque para el campamento y centros alternativos antes de dibujar la vista de ambas estructuras. [Detalle y prueba breve](docs/pruebas/terreno_de_parcelas_0_1_119.md).

**0.1.118.** Vista previa opcional con partículas privadas y segunda inspección para el herrero y la grieta. [Uso y prueba](docs/pruebas/vista_de_parcela_0_1_118.md).

**0.1.117.** Grietas automáticas con plazo persistente, ensayo de un minuto y estado público en la agenda. [Uso y prueba](docs/pruebas/grietas_programadas_0_1_117.md).

**0.1.116.** Modelo de Blockbench ligado al ítem de agenda y animaciones de la interfaz. [Captura, modelo, animación y prueba](docs/pruebas/agenda_0_1_116.md).

**0.1.115.** Libro público con cuatro dobles páginas ilustradas, consulta de estado y calendario, receta de libro + papel y comando para miembros. [Ficha y referencias](docs/disenos/agenda_terreno_y_coloso_costero.md).

**0.1.114.** Nueve posibles centros para el herrero manual, búsqueda automática por franjas, dos anillos para la grieta y salidas alternativas. Reducción de consultas de inventario, HUD y eventos inactivos. [Detalle del lote](docs/pruebas/colocacion_y_rendimiento_0_1_114.md).

**0.1.113.** Una pieza con encantamiento de Warland I admite un segundo libro I del mismo tipo para subir a II por 10 niveles. [Uso y prueba breve](docs/pruebas/mejora_encantamiento_0_1_113.md).

**0.1.112.** El selector coloca el nombre de la pieza en la primera línea y la identifica en la confirmación. [Uso y prueba breve](docs/pruebas/libros_equipo_propio_0_1_112.md).

**0.1.111.** Libros de Warland con equipo personal. Se conserva la interfaz del cofre del altar y de los dos cofres ocultos. Retirado el ensayo físico.

**0.1.110.** Primer lote estable de libros y cofres por dueño. Añade un submenú de ensayo y usa server 2.12.0 con motor mínimo 1.26.70. Se conserva la interfaz de recompensa de 0.1.109. [Guion único y evidencia](docs/pruebas/libros_y_cofres_estables_0_1_110.md).

**0.1.109.** Retirado el formulario del yunque y el comando de muestras. Fusión de libros Warland suspendida; el equipo ya encantado conserva sus efectos. [Detalle y prueba](docs/feedback/grieta_0_1_109.md).

**0.1.108.** El yunque estable reconoce los libros del altar y el núcleo. Incluye Sifón Astral, Impulso Cinético y Égida de Contraataque en niveles I y II. [Uso y prueba](docs/feedback/grieta_0_1_108.md).

**0.1.107.** Los tres cofres tienen una ventana personal con iconos, selección de pilas y botín mejorado. El Heraldo tiene 400 PV y resistencia según el máximo de defensores simultáneos. [Detalle y prueba](docs/feedback/grieta_0_1_107.md).

**0.1.106.** Reparto de provisiones y materiales en las dos cámaras secretas. Cada jugador puede cobrar cada cofre una vez por visita. [Tabla y prueba](docs/feedback/grieta_0_1_106.md).

**0.1.105.** La victoria final abre el cofre personal durante 30 s. Se registra el daño de cada defensor y su entrega para impedir cobros repetidos. [Guion y tabla de botín](docs/feedback/grieta_0_1_105.md).

**0.1.104.** Animaciones de combate para las primeras tres oleadas, rotura del portón sincronizada con la espada y mayor daño del Heraldo a los defensores. [Guion y evidencia](docs/feedback/grieta_0_1_104.md).

**0.1.103.** Heraldo R8, duelo desde dos flancos, cámara de entrada y seis diseños de las oleadas. [Guion y evidencia](docs/feedback/grieta_0_1_103.md).

**0.1.102.** Cuarta oleada con el Heraldo R4, entrada por el muro norte, tajos y refuerzos. Tras la tercera, el núcleo recupera hasta 500/500 PV. [Recorrido y prueba](docs/feedback/grieta_0_1_102.md).

**0.1.101.** Completar cada oleada restaura hasta 30 PV al cristal. El equipo puede recuperar otros 100 PV por oleada mediante canalización. [Prueba del lote](docs/feedback/grieta_0_1_101.md).

**0.1.100.** Cada participante puede aportar 20 PV en el mismo pulso, hasta 100 PV totales de reparación por oleada. [Detalle y prueba](docs/feedback/grieta_0_1_100.md).

**0.1.99.** Daño de los Rompedores al cristal reducido a la mitad y pulso de reparación de 20 PV. [Detalle y prueba](docs/feedback/grieta_0_1_99.md).

**0.1.98.** Reparación manual del Núcleo Astral durante la defensa, con pulsos y un cupo compartido por oleada. [Detalle y prueba](docs/feedback/grieta_0_1_98.md).

**0.1.97.** Tres oleadas consecutivas con el mismo núcleo. Refuerzos según el grupo presente, Rompedores con aspecto vanilla y ensayo directo de la tercera. [Criaturas, ritmo y guion de prueba](docs/feedback/grieta_0_1_97.md).

**0.1.96.** Dos oleadas enlazadas por defecto, puestos de tiro laterales y pulso de Oscuridad I. Se puede ensayar cada oleada por separado. [Guion del lote](docs/feedback/grieta_0_1_96.md).

**0.1.95.** Pulso espacial en la superficie, sonido individual al cruzar y almacén tras el muro de la cámara inferior. [Detalle y prueba](docs/feedback/grieta_0_1_95.md).

**0.1.94.** El acceso a los cofres requiere descubrir un mecanismo o una bajada lateral. El altar gana tres niveles regulares y la grieta de suelo tiene textura animada y sonido espacial. [Guion y evidencia](docs/feedback/grieta_0_1_94.md).

**0.1.93.** La galería conecta ambos descansillos detrás del ventanal, el núcleo usa seis caras facetadas y las botas adoptan la trayectoria de Salto II y III. [Recorrido y prueba](docs/feedback/grieta_0_1_93.md).

**0.1.92.** Desarrollo agrupado por evento y apariciones de colosos configurables desde el mismo programador del herrero y el meteorito. [Ajustes y prueba](docs/feedback/programacion_0_1_92.md).

**0.1.91.** Primera grieta jugable. Exterior R4, cámara R2, núcleo de 500 HP, primera oleada y botas de ensayo para el salto cinético. [Detalle](docs/feedback/grietas_0_1_91.md).

**0.1.90.** Armaduras astrales en la forja, bonos a media vida, bendición y oscuridad ambiental. Arco con Lentitud III, dash encadenado y contacto corregido. [Detalle y prueba breve](docs/feedback/equipo_astral_0_1_90.md).

**0.1.89.** Descripciones de conjunto en el inventario y ajuste de las cuatro armas astrales. [Detalle](docs/feedback/equipo_astral_0_1_89.md).

## 0.1.88 · Daño de los cuatro ataques especiales contra armadura encantada

Martillo de 11 HP, báculo de 10 HP y alcance de mandíbulas de 8 bloques. Bonos de cuatro piezas contra melee de jugadores (Geoda) o proyectiles de jugadores (Quitina). Ajustado el daño de contacto del latigazo, la emboscada, el desplome y las esquirlas del mortero. [Mediciones y prueba breve](docs/feedback/colosos_proteccion_iv_0_1_88.md).

## 0.1.87 · Armaduras y daño de colosos

Las piezas otorgan 5/10/8/5, el puño respeta la defensa y la Quitina completa amortigua las quemaduras. Los cuatro ataques nuevos de los jefes usan el nivel alto aprobado. [Balance, medidas y prueba breve](docs/feedback/balance_colosos_0_1_87.md).

## 0.1.86 · Inmersión en tercera persona y retirada de la cocción directa

Los fragmentos de Geoda y Quitina pasan por la mesa antes del alto horno. [Vídeo, cambios y prueba breve](docs/feedback/equipo_colosos_0_1_86.md).

## 0.1.85 · Cubierta de Geoda, gestos, daño de Quitina y materiales

Revisión del equipo a partir de las dos grabaciones en supervivencia. [Revisión de los dos vídeos y prueba breve](docs/feedback/equipo_colosos_0_1_85.md).

## 0.1.84 · Armaduras y armas de Geoda y Quitina

Integración de las cuatro piezas de cada set y sus dos armas, aleaciones y forja con combustible. [Guion de prueba](docs/feedback/equipo_colosos_0_1_84.md).

## 0.1.83 · Ataques defensivos de los colosos

Cuatro ataques con aviso, zona de impacto y siete segundos de separación entre habilidades ofensivas. El menú de recorrido corto permite ensayarlos individualmente. [Daño y prueba](docs/feedback/colosos_0_1_83.md).

## 0.1.82 · Mordida, pisada y apoyo de la geoda

Los dos impactos infligen 12 puntos de daño base. La geoda adapta la longitud de sus patas en pendiente desde la unión al cuerpo. [Prueba y evidencia](docs/feedback/colosos_0_1_82.md).

## 0.1.81 · Marcha de los colosos

El cliente suaviza el avance y las alturas del cuerpo y las patas entre dos muestras de terreno. [Evidencia y prueba breve](docs/feedback/colosos_0_1_81.md).

## 0.1.80 · Colosos adaptados al relieve

La altura del recorrido y el apoyo físico se calculan por separado. El ciempiés flexiona cada tramo y la geoda apoya sus cuatro cascos. [Evidencia y prueba breve](docs/feedback/colosos_0_1_80.md).

## 0.1.79 · Apoyo de los colosos sobre el terreno

La geoda se inclina con la ladera. El ciempiés puede apoyar la parte delantera y la trasera en vertientes distintas. Las invocaciones manuales comprueban dónde podrán avanzar después de girar. [Prueba de las dos especies](docs/feedback/colosos_0_1_79.md).

## 0.1.78 · Pausas, desplazamiento y petrificación

Las acciones especiales detienen la marcha. El cuerpo completo comprueba el terreno y la geoda forma roca en terreno irregular junto a espectadores. [Grabación y prueba breve](docs/feedback/colosos_0_1_78.md).

## 0.1.77 · Colosos tras la prueba en sabana y desierto

Corrección del esqueleto del ciempiés y de la pisada de la geoda. Rutas y vida ampliadas, sacudida antes de cada lote y fundición exclusiva en alto horno. [Cambios y prueba breve](docs/feedback/colosos_0_1_77.md).

## 0.1.76 · Invocación en cualquier bioma

La prueba de un minuto y el recorrido completo buscan espacio en ocho direcciones. Los recorridos manuales pueden girar al encontrar obstáculos. [Prueba y evidencia](docs/feedback/invocacion_colosos_0_1_76.md).

## 0.1.75 · Colosos errantes

Primer paquete de las dos criaturas aprobadas, sus cuatro ítems y el evento manual. Ensayo de 1 minuto y recorrido completo. [Ficha de entrega](docs/feedback/colosos_errantes_0_1_75.md).

## Estudio artístico · Coloso de Geoda R1 (sin nueva versión del addon)

9 de diciembre: referencias revisadas en el orden pedido (vídeos Coloso/Ciempiés, moodboard y documento del evento). Construido únicamente el Coloso mediante Blockbench MCP: 203 cubos, 24 huesos, atlas original 256×256 y cinco clips de reposo, marcha, pisada, sacudida y postura de petrificación. Exportaciones y copia para Blockbench 4 guardadas en models_src; preview real del modelo y vídeo de estudio en previews.

Comprobaciones de UV/texturas/JSON y estructura/animaciones pasan técnicamente; no se ejecutó Bedrock. **Por validar visualmente por el usuario.** Se detiene aquí antes de integrar o modelar el Ciempiés. Versión 0.1.74, paquetes, servidor y Sports intactos. [Vista y vídeo](previews/coloso_geoda/revision_01/README.md) · [Fuente y límites](models_src/colosos/geode_colossus/revision_01/README.md).

## Segunda revisión 0.1.74 · Prueba forja, 21:21

**Pasa [ind][PC], alcance observado:** cancelar conserva 2/2; compra de Dagas con pilas exactas; recuperación del **Arco** tras mover la pieza y reconectar (`conflict` → `committed`, sin doble cobro visible); compra de Lanza gastada con previsión 28/2030; vencimiento/retirada; respaldo manual OFF y vuelta a ON. **Rechazo conservador:** inventario lleno conserva 1/2, bloqueo de forja en conflicto y búsquedas sin claro seguro. No hay aparición aleatoria exitosa observada en terreno natural.

Usuario reporta pruebas individuales correctas y excluye PvP por falta de compañero. **No probado:** PvP/impulsos, compras simultáneas y forja móvil, más negativos no individualizados en el vídeo. No repetir compras básicas ni pedir otra ronda general. Se puede continuar el diseño del siguiente evento; A2/Hito 0A siguen abiertos. Revisar la selección restrictiva de terreno antes de pedir más búsquedas. Solo documentación/evidencias; versión y servidor intactos. [Informe con tiempos y límites](evidencias/0.1.74/revision_prueba_forja_02/README.md).

## Revisión posterior 0.1.74 · vídeo Prueba forja

Vídeo actualizado de 718,766732 s, PC, revisado visualmente por muestreo de toda su duración y capturas exactas. Pasa [ind][PC], con alcance delimitado: aparición/avisos, límite de dos compras, rechazo tras reconectar, recuperación de Guadaña de muestra con Player real, revisión de recibo terminado, retirada visible y configuración persistente. El ensayo rechazó primero equipo propio y después aceptó muestras: Rechazo conservador esperado. No se infieren nombres/encantamientos en la recuperación: esa muestra no los tenía.

Faltan cancelación sin cupo, cupo 1/2 después de recuperar, conflicto AJENA, PvP/impulsos con dos jugadores, simultaneidad/móvil y resultado final de búsqueda aleatoria. La última pantalla conserva meteorito ON/24 h y Herrero ON/3 impactos/35 min; no se alteran esos valores desde herramientas. Aviso de servidor lento durante sondeo de meteorito observado, causa no atribuida. Mensaje redundante de compra completada al revisar recibo terminado no demuestra duplicación. A2 e Hito 0A no se cierran. Sin cambios de código, paquete o servidor. [Guion reducido](docs/feedback/visitas_herrero_0_1_74.md) · [Informe y tiempos](evidencias/0.1.74/revision_prueba_forja/README.md).

## 0.1.74 · Visitas del Herrero, programación y recuperación

Autorizados los cinco pendientes del cierre 0.1.73. Usuario pide configurar ambos eventos por menú y elige Visitas ON; automatismos OFF inicialmente, valores editables 48 h/3 impactos/35 min y meteorito 168 h. Prueba corta 3 min. Ciclo persistente con anuncio/aviso/retirada, cupos de 2 por jugador/visita, santuario de 15 bloques, sonido/chispas de compra y revisión conservadora de forjas. Nueva visita conserva identidad/plazo al reiniciar; preview antigua conserva retirada anterior. Campamento y meteorito no se solapan.

686 pruebas pasan; 84 JSON/205 archivos comprobados. BDS aislado 1.26.70.3: cuatro fases comprueban visita/reinicio, compra parcial con un único cobro/cupo y datos nativos, retirada de 30 bloques/NPC/área al vencer y búsqueda a 317,52 bloques del spawn con limpieza posterior. La compra de la sonda usa vagoneta con contenedor, no Player. El ensayo humano de muestras permite comprobar recuperación tras pausa/reconexión. Ninguna prueba automática valida cliente.

**Por validar:** nuevas funciones, Player real, santuario/impulsos indirectos, móvil y multijugador. A2 continúa En desarrollo, sin hitos Hecho. Conserva precios, arte y stats; Sports en solo lectura. [Guion único](docs/feedback/visitas_herrero_0_1_74.md) · [Diseño y límites](docs/disenos/visitas_herrero_programacion_0_1_74.md) · [Evidencia](evidencias/0.1.74/README.md).

Instalada en BDS **1.26.70.3** a las 18:18, Venue 0.1.74 y Sports 1.10.50 cargados, TCP 19132 abierto. 205 archivos iguales entre compilado/paquete/servidor, sin sondas en producción; 1333 anteriores protegidos intactos. SHA `ff54048759e74d65507888ee1d967f6c72401db6fc8f4de8589ce18fede67730`. Respaldo `venue/integracion_servidor/respaldos/20261209_181831_328175707`. Cliente **No probado**.

## Resultado posterior 0.1.73 · compras como miembro

`Prueba forja.mp4` actualizado, 37,9065 s. Usuario confirma funcionamiento como miembro; vídeo muestra rango Miembro, rechazo de gamemode y entregas de las cuatro armas. **Pasa [ind][PC]: compra de Lanza, Guadaña, Arco y Dagas sin OP con materiales propios.** OP restituido por solicitud expresa, sin cambiar supervivencia. Recibos, recuperación de Player, casos ambiguos, pruebas simultáneas y móvil no quedan cerrados por esta grabación. A2 sigue En desarrollo. Sin cambios de código, paquete ni versión. [Pendientes del Herrero](docs/feedback/cierre_herrero_0_1_73.md).

## 0.1.73 · Forja con materiales propios para todos

Usuario confirma compras de operador, conservación de nombres/encantamientos y blaze, y autoriza acceso con materiales propios para todos. `Prueba forja.mp4` (184,4865 s), revisado por muestreo: PC, herrero y yunque cerca, rechazo por falta de combustible; entregas de Dagas, Lanza, Guadaña y Arco, Guadaña «Death» con Afilado V. Desgaste, reconexión y cortes no quedan confirmados individualmente por estas imágenes.

Retirada restricción OP en selección y confirmación del campamento. Mantiene cuatro recetas, 2 polvos de blaze, una confirmación, preservación/prevalidación de datos y diarios de recuperación anteriores. No mezcla muestras con materiales propios. Muestras gratuitas, colocación/limpieza y menú de Desarrollo siguen protegidos. Sin cambios de arte, combate, precios o Sports.

675 pruebas automáticas pasan; TypeScript y 84 JSON/199 archivos comprobados. Pruebas nuevas cubren cuatro ofertas sin OP, cobro, cancelación, falta de combustible, separación de muestras, dos compradores sin permisos y cambio de permisos durante confirmación. Esto no valida cliente. **A2 En desarrollo; apertura sin OP en cliente Por validar.** Ningún hito marcado Hecho. [Resultado y prueba breve](docs/feedback/forja_publica_0_1_73.md).

Instalada en BDS **1.26.70.3**, Venue 0.1.73 y Sports 1.10.50 cargados; TCP 19132 abierto. 199 archivos coinciden con paquete/compilado/copias. SHA `88adc194029cbb523d7cddb1f75af4494a4d4279d89c927c94c3f8bff64ade8d`. Respaldo `venue/integracion_servidor/respaldos/20261209_174508_692696069`. [Evidencia](evidencias/0.1.73/README.md).

## 0.1.72 · Combustible y recuperación; prueba personal solo para operadores

Usuario autoriza ensayar recuperación e integrar polvo de blaze, y elige limitar piezas sin marca a operadores. Vídeo nuevo Herrero (133,650066 s) muestra menú único y entrega de Guadaña; no valida combustible ni equipo propio.

Cuatro recetas con +2 polvos de blaze, visibles y cobrados dentro de la misma confirmación. Muestras/personal no se mezclan; permiso revalidado al confirmar. Kit ampliado a ocho ranuras, incluye ocho polvos para cuatro trabajos; recibos de 4/6/7 ranuras conservados. Sin cambios de arte, stats, armaduras, calendario o PvP regional.

Esquema 2 en el jugador, salida con recibo propio, reanudación de mezclas exactas antes/después. Se reconstruye la conversión desde la pieza nativa aún presente, no una copia incompleta de NBT; tercer estado bloquea sin escribir. Diarios esquema 1 y precios anteriores intactos, sin combustible retroactivo. Estados terminales no se cobran de nuevo.

673 pruebas pasan; 84 JSON/199 archivos. Diez escenarios BDS aislados: seis parciales guardados (Guadaña en tres puntos, Dagas/Arco/Lanza) terminan una sola compra; cuatro SIGKILL en Guadaña vuelven al estado anterior completo, sin cobro. **Sonda sobre vagoneta con cofre, no Player**: no acredita atomicidad general ni muerte/tercer estado. Dos fallos de preparación de la sonda (ID vacío y propiedad en palo apilable) corregidos; registros conservados. 7 archivos cambiados, 1 nuevo, 191 idénticos; 1270 anteriores protegidos intactos.

**Por validar en cliente; A2 En desarrollo, ningún hito Hecho.** Prueba personal solo para operadores con piezas desechables; demás jugadores siguen en muestras. [Guion único](docs/feedback/forja_personal_combustible_0_1_72.md) · [Diseño/límites](docs/disenos/forja_combustible_recuperacion_0_1_72.md) · [Evidencia](evidencias/0.1.72/README.md).

Instalada en servidor compartido, TCP 19132 abierto y Sports 1.10.50 intacto. 199 archivos idénticos entre compilado, paquete y servidores, sin archivos extra de sondas. SHA `55c581bf3d314860ece39dbc601cb920a629b2a03a426e0df73cda9b7c8daaa8`. Respaldo `venue/integracion_servidor/respaldos/20261205_112034_245810894`. Prueba personal/combustible en cliente **No probado**.

## 0.1.71 · Confirmación breve y menú único del Herrero

Usuario confirma todos los casos individuales de 0.1.70: Pasa por reporte [ind], con PC visible en `Herrero.mp4` de 151,5865 s. Revisión por muestreo: selección redundante de hacha única, entregas de Guadaña/Dagas y aviso de material insuficiente. No inferir móvil ni el caso opcional multiusuario.

Una pieza válida: oferta → confirmación. Varias: selección explícita para no consumir la equivocada, luego una confirmación. Resumen de intercambio acortado. Eliminado acceso al laboratorio en Desarrollo; muestras y repetición, con recibos conservados, reunidas en Herrero y campamento. No se modifican arte, recetas, diario, stats ni restricciones de muestras.

660 pruebas pasan, TypeScript y 84 JSON/198 archivos comprobados. BDS aislado conserva selección de NPC, limpieza y recarga. 6 archivos cambiados, 192 idénticos; 1268 archivos protegidos intactos. **0.1.71 Por validar, ningún hito Hecho.** [Guion de cambio](docs/feedback/herrero_menu_0_1_71.md) · [Evidencias](evidencias/0.1.71/README.md).

Recordatorio del usuario: combustible obligatorio para armas y armaduras. Confirmados en diseño 2 polvos de blaze por trabajo; deben mostrarse, verificarse y cobrarse con los materiales, sin otra confirmación. No implementado aún en este lote de muestras. Para forja personal, completar A2 y el combustible; [trabajo técnico y pruebas humanas posteriores](docs/disenos/salida_forja_personal_A2.md). Armaduras fuera de alcance actual.

Instalada en servidor compartido, TCP 19132 abierto y Sports 1.10.50 intacto. 198 archivos idénticos entre compilado, paquete y servidores. SHA `1cff8eb751fce49c3fe025e9d4b5d8bbcf88935846dc5858e795bf044850567c`. Respaldo `venue/integracion_servidor/respaldos/20261205_021113_262291329`. Nueva UX en cliente **No probado**.

## 0.1.70 · Catálogo de forja en el campamento

El usuario acepta el aspecto del herrero 0.1.69 [ind] y elige una interfaz propia con aspecto de comercio. Cuatro ofertas con iconos, selección de pieza de las 36 ranuras y confirmación de coste/resultado. Mano vacía o cualquier objeto sostenido; Dagas sin sostener palos. Usa formularios Bedrock, sin reemplazar la UI global ni prometer ranuras nativas de aldeano.

Se conserva el laboratorio anterior, recetas y diario de forja. Se revalidan pieza, materiales y sesión antes de cobrar. El NPC es seleccionable y ofrece «Ver intercambios» en móvil; arte R5 y 30 bloques intactos. **Solo muestras:** A2 (recuperación ante cierre abrupto) sigue pendiente para equipo personal; tampoco abre economía pública, calendario, armaduras o PvP regional.

657 pruebas pasan (647 antes); 84 JSON y 198 archivos. BDS aislado comprueba selección del NPC por rayo, sesión vigente/invalidez al retirar, contenedor preservado y recuperación tras recarga. 7 archivos cambiados, 1 nuevo, 190 idénticos; 1265 archivos anteriores protegidos intactos. **Cliente No probado, estado Por validar; ningún hito Hecho.** [Guion único](docs/feedback/forja_catalogo_0_1_70.md) · [Diseño](docs/disenos/forja_interfaz_comercio.md) · [Evidencias](evidencias/0.1.70/README.md).

Instalada en servidor compartido, TCP 19132 abierto y Sports 1.10.50 intacto. Los 198 archivos coinciden entre compilado, paquete, aislado y compartido; sin errores nuevos de carga. SHA `505082be11035613f2a36372b52b344df3678df2e29075edd5c7bdd097933ade`. Respaldo `venue/integracion_servidor/respaldos/20261205_015824_944387519`. Interfaz en cliente **No probado**.

## 0.1.69 · Herrero: acabado vanilla, martillo y chispas

Usuario considera 0.1.68 mucho mejor y pide desplazar NPC/yunque, revisar acabado caricaturesco y enderezar martillo con chispas astrales. R5 desplaza ambos +1 X (izquierda mirando el frente, hacia forja) y +1 Z (atrás); resto de 30 bloques intacto. No invade carpa. Textura basada en texeles oficiales de aldeano/herrero y materiales vanilla, con tintes astrales contenidos. Mismos 33 cubos/UV; martillo Y=90° y locator de contacto. [Guion](docs/feedback/herrero_vanilla_chispas_0_1_69.md).

Dos ráfagas finitas de 6 chispas, a 0,9667 s del ciclo de 1,6 s; vida 0,42 s. Enlace desde el track de efectos del `.bbmodel` porque el exportador MCP observado omitía ese track; sin reloj de script adicional. Calcular contacto y comprobar archivos no valida render en cliente.

647 pruebas pasan; 84 JSON/197 archivos. BDS confirma posición local (1,0,0), contenedores preservados, retirada y recarga. 9 archivos cambiados, 186 idénticos y 2 partículas nuevas; 962 protegidos intactos. **Por validar; ningún hito Hecho.** [Evidencia](evidencias/0.1.69/README.md). Fuera de este lote: forja pública, santuario, calendario y armaduras.

Instalada y verificada en servidor compartido: Sports 1.10.50 intacto, carga sin errores nuevos y TCP 19132 abierto. Los 197 archivos coinciden entre compilado, paquete, aislado y compartido. Respaldo `venue/integracion_servidor/respaldos/20261205_013908_125229634`. SHA `a719c15b60ccb94d381a2d58793c54dd7585ab330b3d25ba1956b8b8b2b7fdd4`. Aspecto/chispas en cliente **No probado**.

## 0.1.68 · Textura aprobada del herrero y distribución R4

Usuario aprueba R4 con condición de conservar calidad y elementos de las imágenes. Exportación directa del mismo `.bbmodel` por MCP Blockbench: 33 cubos, 198 UV comprobadas, PNG idéntico al aprobado y animación exacta conservada. El martillo de mano/espalda mantiene su visibilidad por animación. La iluminación real requiere cliente; no se promete igualdad de captura con el render de estudio.

Distribución de 30 bloques vanilla: forja un bloque atrás, NPC/yunque/afiladora delante, barril de esquina conservado y mesa/loseta retiradas. Retirada por posiciones persistidas; regresión cubre los 33 bloques del registro anterior. Estaciones cerradas, sin forja pública, santuario, calendario ni armaduras. [Guion](docs/feedback/herrero_r4_0_1_68.md).

644 pruebas pasan; 82 JSON/195 archivos. BDS aislado comprueba disposición, posición real del NPC, contenido de barril, retirada manual y recarga. 8 archivos cambiados, 187 idénticos; 957 protegidos sin cambios. **Arte aprobado; integración Por validar.** Ningún hito Hecho. [Evidencia](evidencias/0.1.68/README.md).

Instalada y verificada en servidor compartido: Sports 1.10.50 intacto, carga sin errores nuevos, TCP 19132 abierto. Los 195 archivos coinciden entre compilado, paquete, aislado y compartido. Respaldo `venue/integracion_servidor/respaldos/20261205_012307_526578062`. SHA `1023b9eec03383f684cbe04bd48c662e08210f85c57aa54b36d99ffcb00fd3a8`. Aspecto en cliente **No probado**.

## 0.1.67 · Campamento vanilla y textura del herrero

El usuario acepta dimensiones/distribución en Herrero.mp4 (47,916733 s), pero rechaza la representación como entidades y su acabado. R3 sustituye la carpa y estaciones por 33 bloques vanilla; un solo NPC. Textura del herrero con texeles oficiales, detalles astrales y dimensiones conservados; contacto de martillo ajustado al yunque nativo. Estaciones cerradas en este lote visual, sin forja pública, santuario, calendario ni armaduras. [Guion](docs/feedback/herrero_bloques_0_1_67.md).

Registro independiente previo a cada escritura, retirada inversa/manual/tras reinicio. Se preservan bloques ajenos y contenedores con objetos; la retirada de estos últimos espera a que se vacíen. Entrada de jugador durante colocación cancela y recupera. Un fallo reproducido en BDS por conexiones automáticas de valla quedó corregido con comparación de material/estados estables y regresión.

641 pruebas pasan; 82 JSON/195 archivos. Sonda BDS aislada: 33 bloques, un NPC, ningún campamento entidad; cofres previos y contenido de barril preservados; retirada manual y tras reinicio. 11 archivos existentes cambiados, 182 idénticos, 2 nuevos y 3 RP retirados. 939 archivos protegidos sin cambios, incluidos arte R1/R2, armas, paquetes anteriores y Sports. **Por validar en cliente; ningún hito Hecho.** [Evidencias](evidencias/0.1.67/README.md).

Instalada y verificada en el servidor compartido: Sports 1.10.50 intacto, carga sin errores nuevos y TCP 19132 abierto. Los 195 archivos coinciden entre compilado, paquete, aislado y compartido. Respaldo `venue/integracion_servidor/respaldos/20261205_005748_413051476`. SHA `a34752889f38ca01e320909f306ff6ed842885d0fb5f6fd2e45be758d47c3ae9`. Aspecto de R3 **No probado** en cliente.

## 0.1.66 · Herrero y campamento: integración visual de R1 aprobada

El usuario aprueba el arte R1 y pide verlo en Minecraft. R2 añade la preview desde Desarrollo: campamento y NPC separados, sin suelo artificial, sin escritura de bloques/inventario, atravesables y sin forja pública ni santuario. Martillado y chispas comparten reloj nativo; se conserva el PNG, la geometría relativa y las curvas aprobadas. Una escena como máximo, retirada manual y tras recarga. Armaduras fuera de alcance. [Guion único](docs/feedback/herrero_visual_0_1_66.md).

634 pruebas pasan; 85 JSON/196 archivos. BDS aislado confirma creación, duplicados, cofre preservado, daño bloqueado, retirada parcial/manual, 196 bloques intactos y recarga. 5 archivos anteriores cambiados, 177 idénticos y 14 nuevos. Arte R1 y armas conservados. **Integración Por validar; ningún hito Hecho.** Despliegue e integridad en [evidencias](evidencias/0.1.66/README.md). Las pruebas técnicas no validan el aspecto en cliente.

Instalada y verificada en servidor compartido: Sports 1.10.50 intacto, carga de Venue sin errores nuevos y TCP 19132 abierto. Los 196 archivos coinciden entre compilado, paquete, aislado y compartido. Respaldo `integracion_servidor/respaldos/20261204_211514_712135567`. SHA `4853ff619bd4d82659181b1fefa09961bc51c12d346b9e08f9c9d805193ccb32`.

## 0.1.65 · Dagas: fase suave y corte elevado

Arma.mp4 actualizado (63,700074 s, 20:01) muestra oscilación global, una daga de canto y salida inferior durante golpes al aire y contra mobs. **Animación R9 Falla [ind][PC]**. Caché local contiene R9 exacto; vanilla instalado confirma la fórmula del factor, corrigiendo esa incertidumbre anterior. La sincronización temporal del cliente sigue sin medirse. [Informe](docs/feedback/dagas_animacion_0_1_65.md).

R10 usa un reloj visual por fotograma para gesto y compensación en canales separados. Duración derivada de la constante nativa 0,35 s, sin cambiar combate. Eleva el corte diagonal y amplía el gesto TP a 38° alrededor del mango. Preserva todos los reposos, tamaños, geometría, UV y PNG R9. Preview con cámara fija y escenarios temporales hipotéticos; el salto inicial no mejora en uno de ellos y sigue pendiente la comprobación real. **R10 Por validar; ningún hito Hecho.**

629 pruebas pasan; 76 JSON/182 archivos. 5 archivos cambiados y 177 idénticos; 1939 protegidos intactos. Compilado/paquete/aislado/compartido iguales. Carga BDS sin errores nuevos, Sports 1.10.50 cargado, TCP 19132 abierto. [Evidencia](evidencias/0.1.65/README.md).

Respaldo `venue/integracion_servidor/respaldos/20261204_202121_577150641`. SHA `be3b23c6481f9073f68f2612903e8f30de97f40e898a8918f8b1b67e95a605bc`. Pasiva de escudo, forja personal, recarga al reconectar de primera pareja e Hito 0A siguen pendientes.

## 0.1.64 · Dagas: agarre FP y corte doble visual

El usuario valora «Ya está mejor» R8 y pide agarre FP tipo espada, algo más de tamaño y acción de ambas dagas. Arma.mp4 actualizado durante la tarea (14,0465 s, 19:29) muestra en FP que el swing nativo desplaza la pareja y deja una daga fuera de encuadre. Lectura: R8 sólo tenía reposo, sin corte propio. [Informe y guion](docs/feedback/dagas_agarre_corte_doble_0_1_64.md).

R9 cambia la presentación: escala FP 0,85→0,95, mangos más bajos e inclinados hacia el centro, movimiento visual coordinado. Reposo TP, geometría, UV, textura, BP, daño, cadencia 0,35 s, dash y forja conservados. Los brazos TP mantienen sus animaciones vanilla; no hay override global del jugador. **R9 Por validar; ningún hito Hecho.**

625 pruebas pasan; 76 JSON/182 archivos. 5 archivos cambiados y 177 idénticos; 1903 protegidos intactos. Compilado/paquete/aislado/compartido iguales. Carga BDS sin errores nuevos, Sports 1.10.50 cargado, TCP 19132 abierto. [Evidencia](evidencias/0.1.64/README.md). Pruebas automáticas y estudio no validan el render del cliente.

Respaldo `venue/integracion_servidor/respaldos/20261204_194930_896146296`. SHA `b1e47f74ba6be8b8dca9269134e9362670fb36886062351c8293ad77e681f2ff`. Escudo, forja personal, recarga al reconectar de primera pareja e Hito 0A siguen pendientes.

## 0.1.63 · Dagas más grandes y agarre TP

Arma.mp4 actualizado (46,166761 s): mango enterrado en antebrazo; usuario considera mejor la colocación pero confirma «Demasiado pequeñas». Tamaño/agarre 0.1.62 **Falla [ind][PC]**. Se conserva separación FP valorada favorablemente y visibilidad aceptada R6.

R8 aumenta FP 0,65→0,85 (+30,8 %) y TP 0,85→1,10 (+29,4 %). Posición TP `[0,1.679517,-0.655152]` compensa el padre para bajar el centro del mango 1,5 y adelantarlo 1 en el marco del brazo. Estudio con palma/antebrazo aproximados desde geometrías oficiales Alex/Steve; mano solo de estudio. Seis canales cambian, sin alterar orientación, posiciones FP, geometría, UV, PNG, visibilidad, BP, dash ni combate. [Informe y guion](docs/feedback/dagas_agarre_tamano_0_1_63.md). **Corrección Por validar; ningún hito Hecho.**

623 pruebas pasan; 76 JSON/182 archivos. 4 archivos cambiados y 178 idénticos; 1878 protegidos intactos. Compilado/paquete/aislado/compartido iguales. Carga BDS sin errores nuevos, Sports 1.10.50 cargado, TCP 19132 abierto. [Evidencia](evidencias/0.1.63/README.md). La simulación de palma no valida skins ni el render del cliente.

Respaldo `venue/integracion_servidor/respaldos/20261204_192045_538192478`. SHA `a73478c300b6dfa56944ffbc70f034580de3e42370019e0e2ac77ea7520030c3`. Escudo, forja personal, recarga al reconectar de primera pareja e Hito 0A siguen pendientes.

## 0.1.62 · postura y tamaño de Dagas

Usuario confirma que ambas se ven en Arma.mp4 (63,766733 s): **visibilidad 0.1.61 Pasa [ind][PC]**, sin extender a móvil/offhand ocupado. Solicita una por lado en FP, filo abajo en TP y tamaño cercano a media espada vanilla.

R7 conserva geometría/UV/PNG y el único clip de R6. FP: separación 22 unidades, sube 1 y escala 0,65. TP: escala 0,85 y orientación compensada con filo abajo/punta delante 10° abajo. No se compara píxel vanilla con unidad equipada como equivalencia exacta: proporción aparente Por validar. [Informe, valores y guion](docs/feedback/dagas_postura_tamano_0_1_62.md). **Postura/tamaño Por validar; ningún hito Hecho.**

622 pruebas pasan; 76 JSON/182 archivos. Solo 4 archivos cambian y 178 quedan idénticos; 1853 protegidos intactos. Geometría, controlador/attachable de visibilidad, PNG, BP, combate, forja, dash de 5 s y otras armas conservados. Compilado/paquete/aislado/compartido iguales; BDS carga sin errores nuevos, Sports 1.10.50 cargado, TCP 19132 abierto. [Evidencia](evidencias/0.1.62/README.md). Los estudios y pruebas no validan render del cliente.

Respaldo `venue/integracion_servidor/respaldos/20261204_190529_486152609`. SHA `2c6e6e1348f104042e47698d1bc5177969fcbd82985ee32e57dc786568ab93c6`. Pasiva de escudo, forja personal, recarga al reconectar de primera pareja e Hito 0A pendientes.

## 0.1.61 · Dagas invisibles en FP y TP

Vídeo Arma.mp4 de 31,766734 s: forja/HUD presentes y modelo ausente en FP (18–23 s), TP (27 s) y vuelta a FP (30 s). **0.1.60 Falla [ind][PC]**; versión exacta del cliente/modo gráfico no mostrados. Caché descargada 0.1.60 coincide en cuatro JSON y PNG; no se atribuye a una descarga vieja. Causa única no aislada.

R6 elimina la doble ocultación RC/animación: un clip hold siempre activo, un escritor por hueso y selección por escala; cámara/offhand calculados una vez. Geometría, poses activas, UV, PNG, BP, combate, forja y dash de 5 s intactos. Revisiones y paquetes históricos conservados. [Informe y guion](docs/feedback/dagas_visibilidad_0_1_61.md). **Corrección Por validar en cliente; ningún hito Hecho.**

621 pruebas pasan; 76 JSON/182 archivos comprobados. 6 archivos de paquete cambian y 176 permanecen iguales. 1831 protegidos intactos. Compilado/paquete/aislado/compartido idénticos; carga BDS sin errores nuevos de contenido/script, Sports 1.10.50 cargado y TCP 19132 abierto. Las pruebas estáticas/booleanas no ejecutan el render ni el parser Molang de Bedrock. [Evidencia](evidencias/0.1.61/README.md).

Respaldo `venue/integracion_servidor/respaldos/20261204_185026_341446754`. SHA `2c4d98810db7d67ebbdbed139230392e2432ffb589e99116f042f3ead2b2f572`. Pasiva de escudo, forja personal, recarga completa de primera pareja al reconectar e Hito 0A conservan sus pendientes.

## 0.1.60 · pareja de Dagas aprobada

El usuario aprueba las vistas R4 y pide incluir ambas dagas. R5 creada/exportada con MCP Blockbench: cuatro copias exactas de 28 cubos (FP/TP), dos visibles según cámara y mano secundaria libre. FP comparte raíz y marco; TP conserva anclajes por mano. Consulta de offhand aislada; objeto real tiene prioridad, sin escribir inventario. PNG, UV, BP, combate, forja, partículas y dash de 5 s intactos frente a 0.1.59. La causa única de la izquierda ausente en R3 no está demostrada.

**618 pruebas pasan**; MCP sin errores ni advertencias; fidelidad de cuatro copias comparada independientemente. 76 JSON/182 archivos: 7 cambian y 175 quedan idénticos. Carga BDS aislada y compartida sin errores nuevos; Sports 1.10.50 cargado, TCP 19132 abierto. 182 archivos idénticos entre compilado, paquete y servidores; 1805 protegidos intactos. Respaldo `venue/integracion_servidor/respaldos/20261204_183853_996438186`. SHA `c482cba58e3ec49b37b943ebe9c99b8dfbaf968971a5bbb732c686e1942c85d1`.

[Guion único](docs/feedback/dagas_pareja_aprobada_0_1_60.md) · [Evidencia](evidencias/0.1.60/README.md). Diseño aprobado; visibilidad, agarre y encuadre **Por validar en cliente**. Pruebas automáticas y estudios sin jugador no los validan. Pasiva de escudo, forja personal, recarga completa al reconectar de la primera pareja e Hito 0A pendientes. Ningún hito Hecho.

## 0.1.59 · recarga de Paso Umbrío a5s

Reducción expresa del usuario:10→5s mediante una sola constante. Conserva movimiento0.1.58, recursos R3, ataque, invisibilidad, partículas y forja; respeta plazos antiguos hasta vencer. Nueva reserva persistente y HUD esperan5s. **Por validar**. La pareja R4 permanece como preview pendiente de aprobación; no se integra ni se declara corregida la visibilidad izquierda en cliente. [Guion](docs/feedback/dagas_recarga_0_1_59.md). Ningún hito Hecho.

617 pruebas pasan;76JSON/182archivos comprobados. Solo4archivos de paquete cambian,178idénticos. Comparación contra0.1.58: la única diferencia del módulo de movimiento es la constante de recarga; adaptador y recursos intactos. Carga BDS aislada sin errores de contenido/script. No valida Player.

Instalada0.1.59 junto con Sports1.10.50; TCP19132 abierto, sin errores nuevos de carga.182archivos iguales entre compilado/paquete/aislado/compartido y1629protegidos intactos. Respaldo `venue/integracion_servidor/respaldos/20261203_234303_786397301`. SHA `bb05fecd96ca4774c26daf3f16a16503ef6c75c63e84e3d29297831db58050de`. Cliente Por validar; R4 no integrada.

## 0.1.58 · dash desde suelo; pareja R4 solo preview

Usuario rechaza alcance/carrera y diseño de0.1.57: **Falla [ind]**. Confirma mano secundaria vacía pese a faltar la daga izquierda. Pide dos dagas y aprobar la preview antes de integrar el diseño: **R4 propuesta, NO integrada**. Cambio visual y diagnóstico del anclaje quedan pendientes de esa aprobación y posterior cliente.

Movimiento: arranque aditivo0,45 sobre suelo,12ticks y refuerzos acotados; clasificación por apoyo real en vez de inferir hielo del input. Aire/agua/hielo solo arranque0,39. Objetivo4 con inercia natural, sin TP ni frenado forzado. Conserva partículas, recursos R3, otras armas, stats y forja. Sports solo lectura.

617tests pasan; sonda nativa sobre piedra4,43747bloques e input de carrera sintético no anula el aporte. Hielo3,56311con un aporte. No es Player.425celdas restauradas y carga final aislada sin errores de contenido/script.5archivos de paquete cambian,177idénticos;76JSON/182archivos. **Corrección Por validar; ningún hito Hecho.** [Informe/guion](docs/feedback/dagas_preview_y_dash_0_1_58.md) · [Evidencia](evidencias/0.1.58/README.md).

Instalada0.1.58 junto con Sports1.10.50; TCP19132 abierto, sin errores nuevos de carga. **182archivos iguales** entre compilado/paquete/aislado/compartido, **1627protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_233659_797696550`. SHA `7ac9ea17d1995bf06ef1e084d9f37b7e2e3e657b030c80fd3c69c833bbbfdeff`. **Cliente Por validar; diseño R4 no integrado.**

## 0.1.57 · impulso nativo y Dagas en Blockbench

Usuario rechaza fluidez/agarre de0.1.56: **Falla [ind]**. Acepta partículas **Pasa [ind]** y aprueba **inercia natural** con4bloques como objetivo, sin tope forzado. Vídeo `Arma.mp4`57,316733s; revisado tramo de juego0–51s. Dispositivo/versión no especificados.

Se sustituye el TP por `applyImpulse`: aporte horizontal acotado a8ticks, inicial0,39 y refuerzos de suelo hasta0,20. En aire no refuerza; retención≥0,85 retira aportes restantes para no amplificar hielo/input/empujes. No borra velocidad ni modificaY. Conserva recarga10s, invisibilidad1s, ataque0,35s, partículas y forja. Sports usado como referencia, solo lectura.

Dagas R3 nueva, editable en Blockbench: pivote del mango, cubos con grosor y compensación completa de las poses; mismo PNG aprobado.28tiras por daga,84cubos de recurso/56visibles. Estudios FP/TP son aproximaciones, no prueba de cliente. R1/R2 y paquetes antiguos preservados. **Corrección Por validar; ningún hito Hecho.**

[Informe y guion único](docs/feedback/dagas_impulso_blockbench_0_1_57.md) · [Evidencia](evidencias/0.1.57/README.md). Pasiva de escudo, forja personal, recarga completa de primera pareja al reconectar y Hito0A siguen pendientes.

615 pruebas pasan;76JSON y182archivos comprobados. Sonda final en BDS aislado: impulso horizontal, corredor sólido y recuperación de425celdas; armor_stand recorre2,19226bloques sobre piedra. Carga final limpia de errores de contenido/script. No valida Player ni garantiza4bloques; la distancia depende de la física y necesita cliente.8archivos del paquete cambian y174son idénticos a0.1.56, incluidos BP, PNG, partículas, forja y otras armas. MCP del modelo:0errores/0advertencias; estudio aproximado. [Resultados](evidencias/0.1.57/README.md).

Instalada0.1.57 junto con Sports1.10.50; TCP19132 abierto, sin errores nuevos de carga. **182archivos iguales** entre compilado/paquete/aislado/compartido y **1521protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_232104_378128473`. SHA `76ad6548295a018f4a16e0d132cff2445b8dcb0ef926f4b1ec04863199d380e0`. **Cliente Por validar; ningún hito Hecho.**

## 0.1.56 · corrección de dash y pareja de Dagas

`Arma.mp4`14,816749s: activación sin desplazamiento observado y una sola daga. **Falla [ind]**, dispositivo/versión no especificados. Binarios BDS idénticos contienen `keepVelocity is not supported for player teleportation.` La llamada0.1.55 incluía esa opción y ocultaba la excepción; la sonda anterior con armor_stand no cubría Player. Se elimina la opción, conserva rotación actual explícita, usa yaw horizontal y confirma desplazamiento antes de contarlo. Error visible y una advertencia por intento; sin reembolso automático.

Pareja R2: dos dagas visibles, raíces separadas FP/TP con bindings fijos, izquierda oculta cuando offhand real esté ocupada. Mismo PNG/BP/cadencia/daño/durabilidad/forja; ninguna escritura a la mano secundaria. **607 tests pasan**,76JSON/182archivos; carga BDS aislada sin errores de contenido/script.9nuevos/modificados y173iguales. Prueba Player/encuadre: **Por validar**. Pasiva de escudo sigue pendiente.

Revisión de Sports fuente e instalado: su dash exige doble salto, cancha e inventario deportivo; no se encontró interferencia con Usar Dagas fuera de cancha. Sports permanece intacto. [dagas_dash_pareja_0_1_56.md](docs/feedback/dagas_dash_pareja_0_1_56.md) · [Evidencia](evidencias/0.1.56/README.md). Ningún hito Hecho.

Instalada0.1.56 junto con Sports1.10.50; TCP19132 abierto y sin errores nuevos de carga. **182archivos iguales** entre compilado/paquete/aislado/compartido, **1511protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_224654_827931966`. SHA `d9f54cdf03dbf7c8e18fb43e743d0dee9dff440d0dd7d1e6ec6380f154715629`. Cliente sigue Por validar.


## 0.1.55 · Dagas de Sombra

Usuario aprueba ataque0,35s, daño base6, durabilidad1561, encantamientos de espada, sin penalización de armadura, y **pasiva de escudo pendiente** de prueba con dos jugadores. Integrados ataque nativo con reserva al aire/impacto, Paso Umbrío hasta4bloques/8ticks, Invisibilidad1s, recarga10s persistente y HUD; forja de2palos+2Oscuridad solo de muestra, kit7ranuras y recibos4/6compatibles. Sprite propio derivado deR1, una daga en mano principal, sin ocupar secundaria. BP/arte/combate de Lanza, Guadaña y Arco conservados.

**600 tests pasan**,72JSON/178archivos; sonda BDS verifica duración7ticks, categoría propia, durabilidad1561 y6encantamientos. Corredor probado con actor no jugador: aire, piedra, panel, agua y cabeza; 105celdas restauradas. Carga aislada final sin errores de contenido/script. Dos intentos de fixture corregidos y registrados: hostil en Pacífico rechazado y destino lateral que no tocaba el panel; sin cambios de dificultad ni código para ocultar esas fallas. Esto **no valida cliente**, daño final, táctil ni caída aérea.

[Guion único y límites](docs/feedback/dagas_sombra_0_1_55.md) · [Evidencia](evidencias/0.1.55/README.md). Ataque/forja/Paso Umbrío Por validar; pasiva Por hacer. Forja personal, reconexión de primera pareja y Hito0A pendientes. Ningún hito Hecho.

Instalada en el servidor compartido: Venue0.1.55 y Sports1.10.50 cargados, TCP19132 abierto, sin errores nuevos de contenido/script. **178archivos idénticos** entre compilado/paquete/aislado/compartido; **1504protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_221038_9635999`. SHA `9081a0ad1eb4fbf3fa30f39940d21d69ad124642443e8bfb2add44efca0cebd1`.


[Inicio de Venue](README.md) · [Archivo documental](docs/README.md)

Entrega anterior **0.1.54**, aspecto del Arco. [Evidencia](evidencias/0.1.54/README.md).

## 0.1.54 · aspecto del Arco de Horizonte

**Confirmación posterior del usuario:** «ya esta perfecto el arco». Aspecto de0.1.54 **Pasa [ind]**, sumado a las habilidades y forja con encantamientos aceptadas antes. Dispositivo y casos individuales de TP/móvil/multijugador no especificados; no se extiende la confirmación a esos subcasos. Ningún hito declarado Hecho.

Usuario confirma habilidades y forja con encantamientos de0.1.53 **Pasa [ind]**, en el alcance reportado. Se revisa `Arma.mp4` (438,2334s): muestreo general y carga152–168s. Nueva flecha de carga basada en máscara vanilla, con asta normal y acentos turquesa; escala15/13 (+15,4%) para igualar altura nominal del arco vanilla. Reposo PNG, posiciones/rotaciones, BP, habilidades, forja y otros ítems intactos. Fuente R2 nueva; R1/paquetes inmutables conservados. **Aspecto Por validar; ningún hito Hecho.**

567tests pasan; BDS aislado carga sin errores de contenido/script.70JSON/173archivos,7modificados y166iguales. [Guion visual único](docs/feedback/aspecto_arco_0_1_54.md) · [Evidencia](evidencias/0.1.54/README.md).

Instalada el03/12 a las21:40. **173 archivos iguales** entre compilado, paquete, aislado y compartido; **1202 protegidos intactos**. Venue0.1.54 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_214031_48172355`. SHA `86c96e228c59ff1bbefb6ccb3abdedbcedfe51d974b3618dec84efb586600f07`.

## 0.1.53 · Arco de Horizonte

Usuario acepta prueba breve0.1.52 y coste/espera al cambiar de arma: **Pasa [ind]**. Confirma transferencia de **Irrompibilidad/Filo en ambas armas**: Pasa [ind], niveles/dispositivo no especificados. Reconexión: «Volvió a empezar completa», **Falla [ind]** respecto a preservar restante; incidencia de primera pareja pendiente, no corregida en este lote.

Arco autorizado e implementado: disparo/flecha nativos, gravedad25% con40bloques acumulados, Anclaje agachado radio3/3s/14s/12durabilidad, HUD, recursos R1 y forja de muestras con recibos antiguos compatibles. **Por validar en cliente**. 567 tests y sonda BDS aislada pasan; metadata de7 encantamientos y gravedad/restauración verificadas sin Player. 70JSON/173archivos;26nuevos/modificados y147iguales. Dos revisiones de Codex aplicadas. [Guion único, límites y resultados](docs/feedback/arco_horizonte_0_1_53.md) · [Entrega verificada](evidencias/0.1.53/entrega_verificada.json). Dagas, forja personal y PvP regional pendientes; ningún hito Hecho.

Instalada el03/12 a las21:21. **173 archivos iguales** entre compilado, paquete, aislado y compartido; **1188 archivos protegidos intactos**. Venue0.1.53 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_212138_324944191`. SHA `c59bb9af82db0229373099f1959945cfec664eccb507f54c8caec6b5ebb3e2b8`.

## 0.1.52 · recarga desde el ataque al aire

Usuario acepta HUD y separación del daño0.1.51 **Pasa [ind]**. Nueva petición: que0,70s empiece al atacar también al aire. Implementado `playerSwingStart`, reserva única por movimiento/daño del tick, inicio nativo una vez y guard de daño conservado. Gestos de uso/interacción y Lanza excluidos. **Ampliación al aire Por validar**, sin hito Hecho. 550 tests y sonda nativa con reserva al aire programática pasan; input/animación siguen pendientes. [Informe, guion breve y próximos puntos](docs/feedback/ataque_general_guadana_0_1_52.md).

Instalada el 03/12 a las20:47. **159 archivos iguales** entre compilado, paquete, aislado y compartido; **1185 protegidos intactos**. Sports1.10.50 y Venue0.1.52 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_204702_89565054`. SHA `64de526aff3349245c4b3c66ba0257a4573648391192a429cefe2b1bb5c9de37`. [Verificación](evidencias/0.1.52/entrega_verificada.json).

## 0.1.51 · HUD y cadencia de Guadaña

Arma.mp4 confirma ausencia de HUD; consulta al servidor encuentra etiqueta `warland_blue`. Venue ocultaba mensajes por equipo incluso fuera de cancha: eliminada esa condición sin borrar etiquetas ni tocar Sports. HUD renueva cada 20 ticks y conserva cuenta por segundos. Usuario precisa que falla la pausa **0,70 s entre golpes**, no la recarga14s: guard antes de daño por jugador, duración del componente nativo14ticks, más startCooldown tras golpe confirmado. Barrido secundario, imbuido, Lanza y arte conservados. **Corrección Por validar; ningún hito Hecho.** 542 tests y sonda de cancelación nativa sin Player pasan. [Informe y guion](docs/feedback/revision_hud_cadencia_0_1_51.md).

Instalada el 03/12 a las 20:17. **159 archivos iguales** entre compilado, paquete, aislado y compartido; **1183 protegidos intactos**. Sports 1.10.50 y Venue 0.1.51 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_201749_980611334`. SHA `1a308069e3d094bd5de7df66538257c7daf0d3a4c27baed91b27c2b75d6fda6e`. [Verificación](evidencias/0.1.51/entrega_verificada.json).

## 0.1.50 · botón móvil y cuenta regresiva

El usuario confirma funcionamiento general de Lanza/Guadaña **Pasa [móvil]** en la versión anterior; no especifica teléfono/esquema de control ni confirma cada subcaso pendiente. Implementado: botón contextual desactivado en ambas, cuenta regresiva por segundo sobre experiencia, visible junto con drenaje/carga/resultados; reintentos no envían tiempo al chat. Plazos persistentes, costes, animaciones y combate conservados. **Nueva UI Por validar; ningún hito Hecho.** 535 tests y carga BDS aislada pasan; 63 JSON/158 archivos; siete archivos de paquete cambian, 151 intactos. [Informe y guion breve](docs/feedback/revision_ux_armas_0_1_50.md).

Instalada el 03/12 a las 19:58. **158 archivos iguales** entre compilado, paquete, aislado y compartido; **1181 archivos protegidos intactos**. Sports 1.10.50 y Venue 0.1.50 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_195835_420916447`. SHA `566f027be8583c1b6834e03fb94ffc6256b69008eb75c1426cf814d06b421539`. [Verificación](evidencias/0.1.50/entrega_verificada.json).

## 0.1.49 · recuperación cleanup-target

Incidencia `meteor_132`: error `cleanup-target` durante preparación. Reproducido en agua/lava: fragmento recolocado con dos políticas de retirada incompatibles. Corregido productor; validación estricta intacta. 531 tests pasan y ciclo/limpieza de ladera mojada en BDS aislado confirmados. Reinicio compartido lee fase `survey`, cero celdas, sin escrituras ni impacto; recuperación normal y consulta posterior **Sin evento activo**. **Servidor recuperado; reintento de cliente Por validar; ningún hito Hecho.** [Informe](docs/feedback/incidencia_cleanup_target_0_1_49.md).

Instalada a las 18:28: 158 archivos iguales entre compilado, paquete y ambos servidores; 1179 protegidos intactos. Sports 1.10.50 y Venue 0.1.49 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_182752_403359960`. SHA `99e1fca8696556497541d4fc144d86bee702d06ab818f5e5f1340b3f6b60796d`. [Verificación](evidencias/0.1.49/entrega_verificada.json).


## 0.1.48 · duración del Pulso

Tras revisar el nuevo Arma.mp4 (69,583 s), se aplica la petición del usuario: Caída Lenta del Pulso **60→30 ticks (1,5 s)**. Impulso y Guadaña conservados. 529 tests pasan; 63 JSON / 158 archivos. Solo configuración y tres archivos de versión difieren, 154 iguales. Sonda nativa comprueba 30 ticks de Caída Lenta y 60 de Wither; sin validación de cliente. **Por validar; prueba breve No probado; ningún hito Hecho.** [Informe y único caso](docs/feedback/revision_armas_0_1_48.md) · [Evidencia](evidencias/0.1.48/README.md).

Instalada el 03/12 a las 17:56. **158 archivos idénticos** entre compilado, paquete, aislado y servidor compartido; **1169 archivos protegidos intactos**. Venue 0.1.48 y Sports 1.10.50 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_175613_803333172`. SHA `0cb22825fbcaf7d4a896c35e0243488e4fbcf06f795d2b376bdd6863af7be387`. [Verificación](evidencias/0.1.48/entrega_verificada.json).


## 0.1.47 · elevación y sacrificio visible

Usuario reporta mejora visual de 0.1.46 [ind] y solicita más elevación y reacción al sacrificio. Pulso vertical 0,35→1,0; sonda en vaca: 0,91→5,92 bloques en espacio libre. Guadaña: cuatro daños nativos de 1 HP cada 4 ticks; con Absorción, por decisión expresa, conserva siempre coste en vida roja mediante resta directa y reacción cosmética. Corazones dorados/efecto conservados; total 4 HP, recarga 14 s, carga 5 s y FP/TP aceptadas intactas. [Informe y prueba breve](docs/feedback/revision_armas_0_1_47.md).

529 pruebas automáticas pasan; BDS aislado confirma daño repetido, coste con armadura/Resistencia, preservación de los ocho HP dorados y trayectoria. Sin Player ni render: **Por validar; P1–P4 No probado; ningún hito Hecho.** 63 JSON / 158 archivos; siete cambios y 151 iguales. [Evidencia](evidencias/0.1.47/README.md).

Instalada el 03/12 a las 17:50: **158 archivos idénticos** entre compilado, paquete, aislado y servidor compartido. **1145 archivos protegidos intactos**. Venue 0.1.47 y Sports 1.10.50 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_175000_174778606`. SHA `f8f3b425722808660c6fdbc2babbad775cbaceb801ae346b8eb8deda1f3847b9`. [Verificación](evidencias/0.1.47/entrega_verificada.json). Cliente Por validar.


## 0.1.46 · señales y coste gradual

Usuario acepta TP0.1.45 y autoriza señales de habilidades + lote funcional; añade drenaje visible de vida. Implementado4×1HP cada4ticks, sin carga hasta completar,5s desde pago completo, cooldown14s desde inicio. Abortos conservan cooldown/HP consumidos, sin sacrificio letal. Pulso turquesa, señales de carga/objetivo y HUD más explícitos; cede a Sports/cámara. FP/TP y arte exactos de0.1.45. [Informe](docs/disenos/habilidades_y_lote_0_1_46.md).

522 pruebas pasan; sonda API BDS1.26.62.1 pasa sin Player.62 JSON/157 archivos;13 cambios,144 idénticos. El primer test de contador falló por observar antes del refresco; corregida expectativa de muestreo, sin alterar tiempos del juego. **Estado: habilidades/drenaje y lote humano Por validar; H01–H08 No probado; ningún hito Hecho.** [Guion único](docs/pruebas/PRUEBA_HABILIDADES_0_1_46.md) · [Evidencia](evidencias/0.1.46/README.md).

Instalada el 03/12 a las 17:29: **157 archivos idénticos** entre compilado, paquete, aislado y servidor compartido; **1134 archivos protegidos intactos**. Venue 0.1.46 y Sports 1.10.50 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_172859_969679781`. SHA `30fe728b5683ae1a6d0b0a631b84c9418630996f6227f1826a6e512b80271a89`. [Verificación](evidencias/0.1.46/entrega_verificada.json). Cliente pendiente del guion único.


## 0.1.45 · tercera persona de Guadaña

Usuario confirma fluidez FP0.1.44 y reporta TP diferente en nuevoArma.mp4 de3,9665s. R20 corrige solo el barrido TP: orientado por delante, compensación matricial del swing nativo y agarre conservado. FP, reloj, reposos, arte y combate intactos. [Informe, prueba y siguientes pasos](docs/disenos/tercera_persona_guadana_0_1_45.md).

511 pruebas del addon y6 de fuente pasan;61 JSON/156 archivos. 5 archivos de paquete cambian (2 RP y3 de versión),151 idénticos. **Estado: TP Por validar; FP0.1.44 Pasa [ind] conservada; ningún hito Hecho.** [Evidencia](evidencias/0.1.45/README.md).

Instalada el03/12 a las17:08: **156 archivos idénticos** entre compilado, paquete, aislado y servidor compartido; **1115 archivos protegidos intactos**. Venue0.1.45 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_170811_616596539`. SHA `47741cb241e168e78d9742138f0ab509a14bd82632666c7490173b06f4826d81`. [Verificación](evidencias/0.1.45/entrega_verificada.json).


**Confirmación del usuario:** «Ya esta bien, sigue con los primeros 2 puntos». Ataque TP0.1.45: **Pasa [ind]**, por reporte directo. Se conserva FP aceptada. No confirma automáticamente el resto de controles, costes, recargas o casos multijugador. Autoriza mejorar señales de habilidades y preparar/ejecutar las comprobaciones posibles del lote funcional.


## 0.1.44 · reloj visual de Guadaña

Usuario reporta fluidez insuficiente en 0.1.43. Comparada lanza vanilla: clip adicional hit con 5 claves/0,5 s; ataque principal mediante variables/controlador, sin inventar su número total de claves. R19 conserva las 121 claves/poses R18 y cambia solo avance visual a delta_time, disparado/cancelado por ataque nativo. Mismos 0,70 s, 180°, fases, reposos, arte y combate. [Informe y prueba](docs/disenos/fluidez_vanilla_0_1_44.md).

507 pruebas pasan; 61 JSON/156 archivos verificados. Solo 5 archivos del paquete difieren (2 visuales +3 de versión). **Estado: Por validar en cliente; causa exacta del entrecortado no demostrada; ningún hito Hecho.** [Evidencia](evidencias/0.1.44/README.md).

Instalada el 03/12 a las 16:54: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1105 archivos protegidos intactos**. Venue 0.1.44 y Sports 1.10.50 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_165447_520002854`. SHA `70921b25c1e7f2cf1db7dd5f305e18292c95bbc6759a102ffa192a2ef9fc7cc9`. [Verificación](evidencias/0.1.44/entrega_verificada.json).


**Confirmación del usuario · 3 de diciembre de 2026:** «Ahora si». Fluidez visual de la guadaña 0.1.44: **Pasa [ind]**, por reporte directo. Dispositivo, modo gráfico y subcasos del guion no especificados en esta confirmación; no se extiende a spam, cambio de ítem, TP, efectos ni multijugador. No declara ningún hito Hecho.


## 0.1.43 · claves e interpolación suave

Usuario reporta mejora y pide más claves tras nuevoArma.mp4. R18 aumenta101→121 claves por canal y aplica Catmull-Rom, conservando función objetivo/fases180° y0,70s. Mismos reposos, BP, efectos, arte y combate. [Informe y prueba](docs/disenos/suavizado_guadana_0_1_43.md).

502 pruebas del addon y6 de fuente pasan. Comparación numérica mejora fidelidad entre claves, no acredita FPS ni cliente. Solo animación y3 archivos de versión difieren de0.1.42. **Estado: ajuste de fluidez Por validar; ningún hito Hecho.** [Evidencia](evidencias/0.1.43/README.md).


## 0.1.42 · R17 aprobada y bloqueo de bloques en creativo

Usuario aprueba vídeoR17 y pregunta por corrección de bloques. Se integra tumbar/barrer180°/recuperar exactamente desdeR17 y can_destroy_in_creative=false. Solo creativo; supervivencia no se intercepta. Daño, cooldown, efectos, arte, reposos, Lanza y combate intactos. [Informe y prueba](docs/disenos/integracion_r17_0_1_42.md).

501 pruebas pasan;61 JSON/156 archivos. Solo animación/BP de Guadaña y3 archivos de versión difieren de0.1.41. **Estado: R17 aprobada en vídeo; integración y bloqueo Por validar en cliente; ningún hito Hecho.** [Evidencia](evidencias/0.1.42/README.md).


Instalada el03/12 a las16:40: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1148 archivos protegidos intactos**. Venue0.1.42 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_164008_221488950`. SHA `ba45bc921801fc5ab7cb66a28900e6e8fa2299135e8ff73ebb69b17ffad7b79a`. [Verificación](evidencias/0.1.42/entrega_verificada.json).


## 0.1.41 · corte lateral con remate bajo

Se revisan Arma.mp4 y únicamente8s–final de Gemini. R15 cambia solo offsets attack FP/TP: preparación contenida, cruce a izquierda, inclinación/remate bajo y retorno. No incorpora efectos de la referencia. Cooldown0,70s, reposos aceptados, arte y combate intactos. [Informe, estudio y prueba](docs/disenos/movimiento_referencia_0_1_41.md).

500 pruebas pasan;61 JSON/156 archivos. Solo animación Guadaña y3 archivos de versión difieren de0.1.40. **Estado: nuevo movimiento Por validar; resto de pendientes permanece; ningún hito Hecho.** [Evidencia](evidencias/0.1.41/README.md).


Instalada el03/12 a las16:02: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1083 archivos protegidos intactos**. Venue0.1.41 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_160255_442397157`. SHA `b35e2e69e45a68c440dd83cecab3f583472c14aa9aae8ed5f333977144412a4f`. [Verificación](evidencias/0.1.41/entrega_verificada.json).


## 0.1.40 · barrido lateral y cadencia nativa

Guadaña cambia offsets verticales por horizontales FP/TP, reposos idénticos. Cooldownattack categoría propia y swing0,70s desde una constante. Scripts de combate, hitbox, daño/durabilidad, partículas y lanza intactos. 499 pruebas pasan; BDS registra categoría y14ticks. **Spam/animación en cliente No probado.** [Esquema y prueba](docs/disenos/barrido_horizontal_0_1_40.md).

Instalada el03/12 a las15:43: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1058 archivos protegidos intactos**. Venue0.1.40 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_154351_224990922`. SHA `2f63a482f5766a051ccc700952cabae07a1acf6aed3539be634d86800839e551`. [Verificación](evidencias/0.1.40/entrega_verificada.json).


## 0.1.39 · ataque de Guadaña y lectura de habilidades

Postura0.1.38 aceptada y conservada. Guadaña recoge/baja/retorna según fase nativa; lanza conserva animaciones vanilla. Pulso turquesa direccional, motas de levitación, carga violeta y señal de Wither separadas. Sin nuevos costes/daño/recargas. 496 pruebas y sonda BDS de carga/reinicio pasan;61 JSON/156 archivos. **Animaciones/efectos Por validar.** [Recorrido único](docs/disenos/animaciones_habilidades_0_1_39.md).

Instalada el03/12 a las15:25: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1048 archivos protegidos intactos**. Venue0.1.39 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_152554_638463025`. SHA `423b5fd6579b7921711a99f2da05c6b4a65af36b7fab8f919507371b1b3e5e1c`. [Verificación](evidencias/0.1.39/entrega_verificada.json).


## 0.1.38 · fino84 elegido

Integra FP exacta del estudioR11/fino84 y conserva TP0.1.37. FuenteR12 nueva, revisiones anteriores inmutables. Geometría, textura, BP funcional y Lanza intactos. 491 pruebas pasan;57 JSON/151 archivos. **Integración Por validar en cliente.** [Detalle](docs/feedback/integracion_fino84_0_1_38.md).

Instalada el03/12 a las15:14: **151 archivos idénticos** entre compilado/paquete/aislado/servidor, **1040 archivos protegidos intactos**. Venue0.1.38 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_151434_935200236`. SHA `72d3547cc4f40f04df77411df57a3172456e108864df374d885998afb2351dc7`. [Verificación](evidencias/0.1.38/entrega_verificada.json).


## 0.1.37 · filo y agarre de Guadaña

FP gira la hoja hacia delante y aumenta escala0,8→0,95. TP conserva giro/escala y baja/adelanta el agarre. Arte, geometría, pivote, BP y Lanza intactos. FuenteR10; R9 y0.1.36 conservadas. 491 pruebas pasan,57 JSON/151 archivos. **Por validar FP/TP.** [Detalle](docs/feedback/ajuste_guadana_0_1_37.md).

Instalada el03/12 a las14:51: **151 archivos idénticos** entre compilado/paquete/aislado/servidor y **1000 archivos protegidos intactos**. Venue0.1.37 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_145126_715233148`. SHA `afe3bfff9f61873c3cd85e3ce925dd1f3361ca189b32d90642f83bac1193e4f8`. [Verificación](evidencias/0.1.37/entrega_verificada.json).


## 0.1.36 · Guadaña FP en tres ejes

Pose FP `[105.12,10.95,-28.07]`, posición `[0.66,2.19,0.86]`, escala0,8. Pivote, geometría, textura y TP conservados; Lanza y mecánicas intactas. R9 separada y R8/0.1.35 inmutables. 491 pruebas pasan;57 JSON/151 archivos. **Por validar en cliente.** [Inspección y prueba](docs/feedback/ajuste_guadana_0_1_36.md).

Instalada el 03/12 a las 14:43: **151 archivos idénticos** entre compilado/paquete/aislado/servidor, **992 archivos protegidos intactos**. Venue 0.1.36 y Sports 1.10.50 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_144304_142766570`. SHA `e4682186bab5a0d3dd07ddd7d4f1d87be031cf8a78764a3e5cc59bb9ae854faa`. [Verificación](evidencias/0.1.36/entrega_verificada.json).


## 0.1.35 · Compensación FP desde captura

Único cambio visual: giro FP140→153°X Bedrock. Estimación local de la captura para corregir la inclinación restante; no se atribuye certeza al preset anterior ni se modifica el jugador. Geometrías, PNG, agarre, TP, Lanza y BP funcional idénticos a0.1.34.

491pruebas pasan,57JSON/151archivos. **FP Por validar.** [Método/límites](models_src/items/weapons/revision_08/README.md) · [Prueba breve](docs/feedback/revision_armas_0_1_34.md) · [Entrega](evidencias/0.1.35/entrega_verificada.json). Animaciones/partículas solicitadas para el siguiente tramo, después de cerrar FP.

Instalada el03/12 a las14:29: **151archivos idénticos** entre compilado/paquete/aislado/servidor y **984archivos protegidos intactos**. Venue0.1.35 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_142950_732614145`. SHA `2e4b26351c008d2b61145ad455991f490827994de71c77a61d9e3c0a5835ed32`. [Verificación](evidencias/0.1.35/entrega_verificada.json).

## 0.1.34 · Guadaña en primera persona

El usuario acepta visual de Lanza y Guadaña TP0.1.33 [ind]. Se modifica únicamente la rotación FP120→140°X Bedrock, manteniendo agarre. Ajuste comprobado con proyección en perspectiva del preset; no equivale a validación del cliente.

491pruebas pasan;57JSON/151archivos. Paquete cambia solo animación Guadaña y versión; Lanza, TP, texturas, geometrías y BP funcional idénticos a0.1.33. **FP Por validar.** [Prueba de20–30s](docs/feedback/revision_armas_0_1_33.md) · [Entrega](evidencias/0.1.34/entrega_verificada.json).

Instalada el03/12 a las14:13: **151archivos idénticos** entre compilado/paquete/aislado/servidor y **976archivos protegidos intactos**. Venue0.1.34 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_141312_8082627`. SHA `4bfae9560f32fedcb4d44a7f07660865fda4ffe55fb0e5f3600610cf66ccb53e`. [Verificación](evidencias/0.1.34/entrega_verificada.json).

## 0.1.33 · poses de Guadaña y Lanza explícita

Guadaña conserva agarre, geometría, textura y grosor aceptados; pose FP más vertical y TP con hoja hacia fuera. Lanza cambia texture_mesh por190prismas desde el contorno de la imagen aprobada; PNG y animaciones nativas intactos. Raíz/binding y mecánicas conservados. Ambas fuentes editables/exportadas con Blockbench.

491pruebas pasan;57JSON/151archivos. Solo cambian geometría Lanza, animación Guadaña y archivos de versión. No se repite sonda de forja sobre BP funcional idéntico. **Por validar en cliente.** [Galería](previews/armas/revision_06/index.html) · [Prueba breve](docs/feedback/revision_armas_0_1_32.md) · [Entrega](evidencias/0.1.33/entrega_verificada.json).

Instalada el03/12 a las14:05: **151archivos idénticos** entre compilado/paquete/aislado/servidor, **960archivos protegidos intactos**. Venue0.1.33 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_140536_627195635`. SHA `86529b7168a342d22108b95881751b1155ecc4c8120afec3b1fd85975f44f412`. [Verificación](evidencias/0.1.33/entrega_verificada.json).

## 0.1.32 · agarre de Guadaña y profundidad de ambas armas

Guadaña R5 desplaza cubos y pivotes al punto de mano `[0,24,0]` y aumenta espesor0,5→1. Lanza conserva arte1254 con profundidad1 en espacio de entidad. Texturas, animaciones, comportamiento y forja idénticos a0.1.31. Proyecto Blockbench, exportaciones y estudio con brazo de referencia documentados.

490 pruebas y57JSON/151archivos comprobados. BP funcional idéntico; no se repite la sonda de forja ni se considera validado el RP por sus resultados anteriores. **Por validar en cliente.** [Comparativa](previews/armas/revision_05/index.html) · [Prueba breve](docs/feedback/revision_armas_0_1_31.md) · [Entrega](evidencias/0.1.32/entrega_verificada.json). SHA `7e538ad9365a3774723e026ec5b0ab7d9bed1d97dde4ee2121c5aced3971e01e`.

Instalada el03/12 a las13:48: **151archivos idénticos** en compilado/paquete/aislado/servidor y **948archivos protegidos intactos**. Venue0.1.32 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_134846_328590113`. [Verificación](evidencias/0.1.32/entrega_verificada.json).

## 0.1.31 · imagen aprobada y perspectivas de Guadaña

Lanza utiliza PNG original de previews (icono exacto, entidad reflejada sin alterar píxeles). Guadaña se importa/exporta desde Blockbench y separa FP/TP; corrección de90°X Bedrock en FP alrededor del mismo agarre. TP, textura y swing heredado conservados. Bounds cubren ambas poses. Mecánicas sin cambios.

490 pruebas, 57JSON/151archivos y sonda BP nativa/reinicio. **Por validar en cliente.** [Comparativa](previews/armas/revision_04/index.html) · [Prueba breve](docs/feedback/revision_armas_0_1_30.md) · [Entrega](evidencias/0.1.31/entrega_verificada.json). Paquetes anteriores intactos. Instalada a las13:32 del03/12. 151archivos cotejados con servidor y Sports1.10.50 conserva su carga. SHA `5cb2529c37b4b4c091da36861da65d0b05d261a7fbc5dab2f808fe2b224b0354`.

## 0.1.30 · acabado astral y Guadaña de herramienta

Lanza recupera hoja turquesa, engaste cian y mango/remate astral; icono/entidad32 desde la misma fuente, conservando geometría y animaciones. Guadaña conserva PNG R1 y usa geometría propia con pivote de herramienta, mayor longitud propuesta y sentido de hoja corregido, heredando swing del brazo. Mecánicas y forja idénticas a0.1.29.

490 pruebas, sonda nativa de carga/forja/reinicio y 56JSON/150archivos. **Por validar en cliente** mediante [prueba breve](docs/feedback/revision_armas_0_1_29.md). [Entrega](evidencias/0.1.30/entrega_verificada.json); paquetes anteriores inmutables. Instalada el03/12 a las13:13; 150archivos cotejados, Sports1.10.50 y TCP19132 comprobados. SHA `4d445615779d6e05206b64fed26bbf053545c4153c79422ed1c1acaee4b23b15`.

## 0.1.29 · agarre vanilla, objetivos y repetición de muestras

Lanza R2 con icono16/entidad32 separados y animación vanilla; Guadaña conserva PNG32 y usa swing de herramienta. Sin whitelist de hostiles, exclusión de mascotas/jugadores ni interceptor de ataque por arma; protecciones generales permanecen. Repetición de kit confirmada, con historial de recibos y negativas para entrega parcial/confirmación caducada.

490 pruebas, sonda nativa de forja/reinicio y 54 JSON/148 archivos comprobados. Correcciones **Por validar en cliente**. [Feedback](docs/feedback/revision_armas_0_1_28.md) · [Entrega](evidencias/0.1.29/entrega_verificada.json). Paquetes anteriores inmutables. Instalación compartida 03/12 a las 12:55; 148 archivos coinciden y Sports 1.10.50 conserva su carga. SHA-256: `870a589b3f44c26393f4c2b86f700bcc4d84a8037c10015dd2894e69a0106829`.

## 0.1.28 · Lanza Astral y Guadaña del Vacío

Base de combate, recargas persistentes, filtro PvE/protecciones, forja de muestras y Herrero manual. Texturas PNG32 desde R1 aprobada; Lanza con animación/componentes nativos, Guadaña con barrido visual discreto. Pulso12s/12durabilidad y Corte14s/4HP; constantes y geometría de laboratorio documentadas. Sin Arco/Dagas, sin calendario ni PvP regional.

479 pruebas pasan y sonda nativa de candidatos/encantamientos/desgaste/reinicio limpio. 58JSON/151archivos en compilado. Recuperación parcial conservadora; equipo personal no autorizado para forja mientras corte abrupto siga pendiente. **Por validar en cliente.** [Guion](docs/pruebas/PRUEBA_ARMAS_A.md) · [Entrega y hash](evidencias/0.1.28/entrega_verificada.json).

SHA-256 de0.1.28: `f2e1a198f82849c3f057eea440b3036907fa14d7092bf9040485ad4b50f75f16`. Instalación compartida12:26 del03/12; 151archivos cotejados, Sports1.10.50 conservado, puerto19132 comprobado.

## 0.1.27 · brutos y lingotes de Luz/Oscuridad

Cuatro objetos con iconos aprobados (brutos R1, refinados R4), dos recetas de mesa de 8 fragmentos + catalizador y dos de alto horno 1→1. Sin Herrero/equipo ni cambios al meteorito. 442 pruebas y ensayo nativo de seis estaciones/rama, además de reinicio con cuatro objetos en contenedor, pasan. 129 archivos coinciden en compilado, paquete y servidores. Instalado con respaldo a las 01:36 del 03/12. Usuario acepta crafteo, refinado y apariencia [ind] en «Testing new ore»; reconexión personal confirmada después por reporte directo del usuario [ind]. [Revisión](docs/feedback/revision_lingotes_0_1_27.md). [Guion](PRUEBA_LINGOTES_0_1_27.md).

SHA-256: `0d8c0ac5d4cf29d78d9aebad8146b0c8280601a9770c45573b85142ab93f3821`.

La 0.1.26 anterior conserva la corrección de plantas marinas y agua durante formación; permanece inmutable.

SHA-256 de0.1.21: `bd6544dd7d311bec4982f941ac65477d658a09d52cfdbfdefc904a1f42bf1b92`. Compilado/paquete/carga aislada:115archivos idénticos;419pruebas.

SHA-256 de0.1.22: `16ece9cde3189ab766e1148c0a5cfc09a7b8333efb6456635e617f7f15229843`.

SHA-256 de0.1.23: `0be852264b4d67efe6a997c756ed0b55eee042525879334e4bf82e396007deb1`.

SHA-256 de0.1.24: `46dd6487d2124c6564510719e93fb24ee2234b041473ef68ab2c49ddd3062191`.

SHA-256 de0.1.25: `b91758b9901a8d7f2aea3ea59e9ca76dcf0bb5bcaa824b09720cf3c11a8cd437`.

SHA-256 de0.1.26: `47019aa1c3cd61887d16649c953f9a6be9fa51ec1e65bdc00fc19fea6f795aa1`.

| Versión | Fecha | Identidad y alcance | Estado registrado de esa entrega |
|---|---|---|---|
| 0.1.26 | 2026-12-03 | Diario7 conserva agua de seagrass/kelp; inundación de despeje confirmado y Error: phase corregidos. Apariencia intacta. | Instalada00:48;436pruebas y4casos BDS pasan. Cliente Por validar. |
| 0.1.25 | 2026-12-03 | Mismos materiales y mecánica; estela ampliada y sin humo tardío tras preparar cobertura. | Instalada03/12 a00:11;428pruebas y carga compartida pasan. Corrección visual Por validar; plantas marinas pendiente. |
| 0.1.24 | 2026-12-02 | Roca R9, brillo magenta R11, emisión0 y cobertura antes del primer bloque. Caída/forma/24núcleos conservados. | Publicada02/12 e instalada03/12 a00:00;427pruebas, pendiente y recarga seca pasan. Incidencia acuática previa registrada; percepción Por validar. |
| 0.1.23 | 2026-12-02 | Desplazamiento lateral40, reserva48, diario6; partículas breves y sombreado visual, luz0. PNG y24núcleos conservados. | Instalada;423pruebas y4casos BDS pasan. Percepción en cliente pendiente. |
| 0.1.22 | 2026-12-02 | Aclarado R10: sólo paleta de cuatroPNG; fragmento y mecánicas idénticos. | Instalada;419pruebas pasan y carga compartida confirmada. Brillo en cliente Por validar. |
| 0.1.21 | 2026-12-02 | MaterialesR9: detalle16×16, mismoUV512 e ítem transparente. | Publicada e instalada; 419 pruebas, carga BDS y cotejo mecánico pasan. Aspecto en cliente Por validar. |
| 0.1.20 | 2026-12-02 | Polvo en cáscara exterior a altura del cuerpo; flash menor. Misma forma y relevo 4+2. | Instalada; 419 pruebas y una sonda focal pasan. Usuario acepta ciclo visual/minado/limpieza [ind] en «prueba.mp4»; muerte/respawn pendiente. |
| 0.1.19 | 2026-12-02 | Ubicación/recorte de masa sin pilares, 24 núcleos recolocables, polvo anticipado y finito. | Instalada; 418 pruebas, 8 escenarios y una sonda pasan. Visual Por validar. |
| 0.1.18 | 2026-12-02 | Forma R8, base y fragmentos sobre relieve, planificación incremental; destinos líquidos de masa ancha, cálculo de salidas perezoso. | Instalada; 410 pruebas, ocho escenarios y sonda pasan. 113 archivos cotejados; forma Por validar. |
| 0.1.17 | 2026-12-02 | Anclaje físico+10 con compensación visual, material translúcido solo 1–9, caché limitada a preparación de grupos. Misma trayectoria, planes y esquema 5. | Conservada; 384 pruebas, siete escenarios y cinco sondas pasan. 109 archivos cotejados; usuario acepta el nocturno mostrado. Esta versión no incluye R8. |
| 0.1.16 | 2026-12-02 | Despeje mediante fillBlocks por posiciones; esquema 5, lectores anteriores y menú sin nuevos controles. Relevo 0→10 para nuevos eventos. | Instalada; 371 pruebas, diez escenarios BDS y cinco sondas controladas pasan. 109 archivos cotejados, RP sin cambios salvo versión. Silueta negra Por validar; forma R8 solo en estudio. |
| 0.1.15 | 2026-12-02 | Integra empuje, retira su botón; impulsos recurrentes sin TP, audio sin corte a distancia, tierra/césped y formación con tanda base + margen adicional. | Instalada; 354 pruebas y ocho escenarios BDS pasan. 108 archivos cotejados; arte y Sports intactos. Sonido audible y muerte del caso mostrado aceptados; inventario/empuje no letal y presentación pendientes. |
| 0.1.14 | 2026-12-02 | Confirma hasta 32 celdas ya despejadas sin gastar las ocho plazas de escritura; conserva presupuesto, diario, guardias y menú oficial. | Instalada; 338 pruebas y cuatro escenas BDS pasan, 107 archivos cotejados. Relevo nativo 0,74–1,35 s antes; percepción Por validar. |
| 0.1.13 | 2026-12-02 | Oficializa 0.1.12, retira seis interruptores, conserva cinco controles y la recuperación de eventos antiguos. | Instalada; 334 pruebas y administración nativa pasan, 107 archivos cotejados. No repite ni atribuye validación visual. |
| 0.1.12 | 2026-12-02 | Relevo fluido ON aprobado; despeje y masa en pasos persistidos, retorno al relevo, mineral lila solo en 24 núcleos y materiales ordinarios sin falsos rechazos. Esquema 4; OFF conserva 0.1.11. | Publicada e instalada junto a Sports 1.10.50. Pasan 330 pruebas y 15 escenarios BDS; 106 archivos coinciden. Cliente Por validar. |
| 0.1.11 | 2026-12-02 | Atlas R6 aprobado continuo en entidad/cuerpo, 335 bloques y 24 núcleos; corredor real, reloj por despeje confirmado, relevo sin esperar exterior, esquema 3, presupuesto acotado 96/8 y limpieza de enredaderas vecinas. ON aprobado; OFF conserva formación 0.1.10. | Publicada; 296 pruebas y 15 escenarios BDS pasan. Instalada junto a Sports 1.10.50; 104 archivos coinciden. Por validar en cliente. |
| 0.1.10 | 2026-12-02 | Revisión visual R4: corteza/núcleo/atlas coherentes, estela concentrada y polvo más breve. Geometría y lógica iguales a 0.1.9. | Instalada; aceptación estética Falla según usuario, forma aceptada. Superposición/despeje pendientes. 259 pruebas y cotejo técnico de entrega pasan; no equivalen a validación humana. |
| 0.1.9 | 2026-12-02 | Formación al paso de la entidad, cámara breve, masa redondeada, corteza legible, borde oscuro y copas acotadas; diario incremental. ON aprobado, OFF conserva 0.1.8. | Por validar: instalada; 259 pruebas y diez escenarios BDS del compilado final pasan; revisión humana pendiente. |
| 0.1.8 | 2026-12-02 | Cráter según relieve, destrucción permanente, fondo inundado y sondeo reducido a 5.292 lecturas. Cráter adaptable ON aprobado, con respaldo 0.1.7 OFF. | Por validar: 210 pruebas y siete escenarios BDS en el compilado final; revisión humana del cráter y espera pendiente. |
| 0.1.7 | 2026-12-02 | Cámara por progreso, masa sobre relieve sin peldaños, obstáculos destruidos tras confirmar, limpieza por celdas con gente cerca y aleatorio a 128–256 bloques con carga temporal. | Por validar: 178 pruebas y seis escenarios BDS en el compilado final; percepción y Player pendientes. |
| 0.1.6 | 2026-12-01 | Terreno libre (árboles/construcciones), protección de todos los contenedores y datos especiales, botón aleatorio en chunks cargados, cancelación sin escrituras desbloqueada. | Por validar: 131 pruebas y once escenarios BDS; selección con Player y percepción pendientes. |
| 0.1.5 | 2026-12-01 | V3 oficial sin controles de versión, precarga/cámara elevada, empuje sin TP del jugador, daño ambiental y adaptación de relieve/agua/lava. Terreno adaptable ON aprobado. | Por validar: 97 pruebas y siete escenarios BDS; cliente y muerte/respawn pendientes. |
| 0.1.4 | 2026-12-01 | Cámara global automática en Overworld, caída alta/interpolada, audio distante, ocupantes evacuados y daño letal propio con custodia nativa reversible. V3 ON; rutas anteriores conservadas. | Por validar: 61 pruebas, doce escenarios BDS y sonda nativa. Muerte/respawn y percepción de cliente pendientes. |
| 0.1.3 | 2026-12-01 | Feedback v2: retorno de cámara diferido y recuperable, estela, explosión dirigida, disolución de entidad y menú contextual protegido frente a formularios antiguos. V1 e interruptores conservados. | Por validar: 38 pruebas y siete escenarios BDS automáticos; revisión humana pendiente. |
| 0.1.2 | 2026-12-01 | Presentación V2 (ON aprobado para lote): trayectoria física R3, cámara de seguimiento, audio propio, apertura superficial primero y polvo de relevo. Acuses y reintentos del menú. V1 disponible; terreno/inventario/PvP conservan alcance previo. | Por validar: 32 pruebas y seis escenarios BDS automáticos; percepción PC/móvil pendiente. |
| 0.1.1 | 2026-11-30 | Corrección del acceso de operadores a comandos, menús y avisos. Registro y comprobaciones centralizados; comprobación del origen. | Menú Pasa [PC] según usuario el 01/12; incidencias de presentación documentadas. Hitos sin cerrar. |
| 0.1.0 | 2026-11-30 | Primer `.mcaddon` independiente: R3, laboratorio de impacto/cráter/minado/limpieza, marco persistente, menús y muestras 0A. Instalado junto a Sports 1.10.48. | Por validar por el usuario. PvP/producción bloqueados. |

Entrega actual: [warland_venue_0.1.20.mcaddon](paquetes/warland_venue_0.1.20.mcaddon), SHA-256 `5acfeee1aa98030e9afe065e590e4f6229b43aab46d088b6ebc577a4ab07cc18`. 115 archivos cotejados; respaldo `venue/integracion_servidor/respaldos/20261202_222011_726976719`. [Registro](evidencias/0.1.20/despliegue.log).

Entrega conservada: [warland_venue_0.1.19.mcaddon](paquetes/warland_venue_0.1.19.mcaddon), SHA-256 `08fde480aa607350b1b2a6af04f1543f687cdce665c907a62c888231638f3aaf`. 115 archivos cotejados; respaldo `venue/integracion_servidor/respaldos/20261202_215213_137426367`. [Registro](evidencias/0.1.19/despliegue.log).

Entrega conservada: [warland_venue_0.1.18.mcaddon](paquetes/warland_venue_0.1.18.mcaddon), SHA-256 `f3ec0307d1e933fc8177e401e9f35aa723e55739d21564eadb06b014e18b976f`. 113 archivos/36 JSON cotejados entre compilado, paquete, aislado e instalación; Sports, propiedades y paquetes anteriores intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_203200_198433807`. [Registro](evidencias/0.1.18/despliegue.log).

Entrega conservada: [warland_venue_0.1.17.mcaddon](paquetes/warland_venue_0.1.17.mcaddon), SHA-256 `3dfbcdc0a85442544dd2b7e74d83b93ae168ede70a39aefcbda5559b192f15ed`.109 archivos/36 JSON, compilado/paquete/aislado/instalación idénticos.17 paquetes anteriores,365 archivos Sports y propiedades intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_194715_554836561`; meteor_107 continúa abierto. [Registro](evidencias/0.1.17/despliegue.log).

Entrega conservada: [warland_venue_0.1.16.mcaddon](paquetes/warland_venue_0.1.16.mcaddon), SHA-256 `fc67704c872024fe791689930f209257eef45eeba3b1663d3b28849d48b12627`. 109 archivos/36 JSON coinciden entre compilado, paquete, candidato BDS e instalación. Los 16 paquetes anteriores, 365 archivos de Sports y propiedades intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_191303_227060724`; TCP 19132 abierto. Sin evento activo al cierre y sin iniciar un impacto en el compartido. [Evidencia y límites](evidencias/0.1.16/README.md), [estado](evidencias/0.1.16/estado_final.json).

Entrega conservada: [warland_venue_0.1.14.mcaddon](paquetes/warland_venue_0.1.14.mcaddon), SHA-256 `0a2948440f8ce8fb5f29821d89aa14256ff6fb4e54e76ed57a06d0484807ef54`. 107 archivos/36 JSON; cambia solo Venue.js, Constants.js y los tres archivos de versión respecto a 0.1.13. Menú oficial, arte y planes conservados. Respaldo `venue/integracion_servidor/respaldos/20261202_170026_23231431`; meteor_96 continúa abierto tras recarga, Sports y propiedades intactos. [Comparación nativa](evidencias/0.1.14/auditoria/verificacion_final.json), [registro](evidencias/0.1.14/despliegue.log).

Entrega conservada: [warland_venue_0.1.13.mcaddon](paquetes/warland_venue_0.1.13.mcaddon), SHA-256 `58141acf6237d2d1f7956ae107096b6aede84131392f4f6bf163b79034b416d6`. 107 archivos/36 JSON; paridad con compilado, copia BDS y servidor compartido. Sports y propiedades intactos; respaldo `venue/integracion_servidor/respaldos/20261202_164537_482162771`. Meteor_96 continuó en open, sin convertir su plan. [Registro](evidencias/0.1.13/despliegue.log), [decisión](docs/disenos/oficializacion_0_1_13.md).

Entrega conservada: [warland_venue_0.1.12.mcaddon](paquetes/warland_venue_0.1.12.mcaddon), SHA-256 `ee7ace57445eccbf919d24caaa33ac72347064b410269b8954553f0064574b59`. 106 archivos/36 JSON; paridad con candidato BDS y copia instalada. Los 365 archivos de Sports, propiedades del servidor, arte R6 aprobado y 12 paquetes anteriores conservan sus huellas. Respaldo `venue/integracion_servidor/respaldos/20261202_162825_172458863`; listener TCP 19132 comprobado. Relevo fluido ON y sin evento activo al cierre; no se lanzó un impacto en el compartido. [Entrega](evidencias/0.1.12/entrega_verificada.json), [estado](evidencias/0.1.12/estado_final.json), [guion único](PRUEBA_VISUAL_0_1_12.md).

Entrega conservada: [warland_venue_0.1.11.mcaddon](paquetes/warland_venue_0.1.11.mcaddon), SHA-256 `2f5c1f6ee34d4e77b391615bc21e711d5886825e60b48ae40e7f41b606027071`. [Evidencia técnica](evidencias/0.1.11/README.md) y [feedback posterior del usuario](docs/feedback/revision_feedback_0_1_11.md).

Entrega conservada: [warland_venue_0.1.10.mcaddon](paquetes/warland_venue_0.1.10.mcaddon), SHA-256 `fd8ad3ede42f8d4b28995ddbc10898ea637e4681408d71290ccb87aac6292a3c`. 97 archivos/34 JSON, 259 pruebas. Cambian exactamente tres PNG, cuatro efectos y tres archivos de versión; los otros 87 archivos son idénticos a 0.1.9. [Evidencia](evidencias/0.1.10/README.md), [comparativa visual](previews/meteorito/revision_04/index.html), [guion único](docs/pruebas/PRUEBA_VISUAL_0_1_10.md). Instalada el 02/12 a las 13:55 junto a Sports 1.10.50, con respaldo `20261202_135503_608017373`, arranque y TCP 19132 comprobados. Compilado/paquete/instalación coinciden; Sports, R3, referencias y paquetes anteriores intactos. Sin evento activo, ajustes existentes conservados. [Entrega](evidencias/0.1.10/entrega_verificada.json), [registro](evidencias/0.1.10/despliegue.log). No se repiten los diez ensayos BDS de terreno de 0.1.9: lógica y geometría son idénticas. Revisión humana pendiente; inventario/PvP y compatibilidad de partido en espera por petición del usuario. Ningún hito Hecho.

Entrega conservada: [warland_venue_0.1.9.mcaddon](paquetes/warland_venue_0.1.9.mcaddon), SHA-256 `98ac11c605d506af41798f754aabbe0e6a4b1f55e5e5d9be6618c9a0ece2a995`. 97 archivos/34 JSON, 259 pruebas y diez escenarios BDS del compilado final. [Evidencia y alcance](evidencias/0.1.9/README.md), [guion único breve](docs/pruebas/PRUEBA_FORMACION_0_1_9.md), [documento para diseñador](FUNCIONALIDADES_PARA_DISENADOR.md). Instalada automáticamente el 02/12 a las 02:40 junto a Sports 1.10.50, con respaldo y TCP 19132 abierto. Compilado, paquete, BDS aislado e instalación coinciden; 365 archivos de Sports, server.properties, paquetes anteriores y arte R3 intactos. Consulta de las 02:43: sin evento activo, evento/excavación/terreno/cráter/formación/cámara/empuje ON y reducido OFF. [Entrega](evidencias/0.1.9/entrega_verificada.json), [registro del servidor](evidencias/0.1.9/despliegue.log). Ningún hito Hecho ni validación cliente atribuida.

Entrega conservada: [warland_venue_0.1.8.mcaddon](paquetes/warland_venue_0.1.8.mcaddon), SHA-256 `283ad2f49a5d4c656fec09f1dbe64e8e4bf4c469334a3b70b76900551b15e838`. 91 archivos/34 JSON, 210 pruebas y siete escenarios BDS del compilado final. [Evidencia y alcance](evidencias/0.1.8/README.md), [guion único](docs/pruebas/PRUEBA_CRATER_0_1_8.md). Instalada automáticamente el 02/12 a las 01:43 junto a Sports 1.10.50, con respaldo y TCP 19132 abierto. Compilado, paquete, BDS aislado e instalación coincidían; 365 archivos de Sports, server.properties, paquetes anteriores y arte R3 intactos en esa entrega. Consulta posterior: sin evento activo, terreno/cráter/cámara/empuje ON y reducido OFF. [Entrega](evidencias/0.1.8/entrega_verificada.json), [registro del servidor](evidencias/0.1.8/despliegue.log). Feedback posterior pidió cámara breve, destrucción al paso y cuerpo más redondo; sin cierre general de validación.

Entrega conservada: [warland_venue_0.1.7.mcaddon](paquetes/warland_venue_0.1.7.mcaddon), SHA-256 `b2946ace696ddcd39caa83d8c759a16aa2c25662e6a463a5fc74d36e50bf9562`. 89 archivos/34 JSON, 178 pruebas y seis escenarios BDS del compilado final. [Evidencia y alcance](evidencias/0.1.7/README.md), [guion único](docs/pruebas/PRUEBA_SUPERFICIE_0_1_7.md). Instalada automáticamente el 02/12 a las 01:01 junto a Sports 1.10.50, con respaldo y TCP 19132 abierto. Compilado, paquete, BDS aislado e instalación coincidían; 365 archivos de Sports, server.properties, paquetes anteriores y arte R3 intactos en esa entrega. El evento antiguo meteor_73 terminó rollback automáticamente; estado posterior sin evento, ajustes conservados (reducido OFF). [Entrega](evidencias/0.1.7/entrega_verificada.json), [registro del servidor](evidencias/0.1.7/despliegue.log). Aceptación posterior de la presentación y distancia mostradas en «feedback update»; no cierra inventario, PvP ni compatibilidad de partido.

Entrega conservada: [warland_venue_0.1.6.mcaddon](paquetes/warland_venue_0.1.6.mcaddon), SHA-256 `a39607da7b1184a0c8d819d2a01df05d9306728aede139f4c6534b01edba040b`. 85 archivos/34 JSON, 131 pruebas y once escenarios BDS sin clientes. [Evidencia y alcance de cada comprobación](evidencias/0.1.6/README.md), [guion único](docs/pruebas/PRUEBA_TERRENO_LIBRE_0_1_6.md). Instalada automáticamente el 01/12 a las 23:58 con respaldo; Sports 1.10.50, UUID y arte R3 conservados. TCP 19132 abierto y paridad de instalación comprobada. [Entrega](evidencias/0.1.6/entrega_verificada.json). Terreno libre ON; demás ajustes existentes conservados. Solo el usuario valida en cliente.

Entrega conservada: [warland_venue_0.1.5.mcaddon](paquetes/warland_venue_0.1.5.mcaddon), SHA-256 `679f4e5706055532a17b43bfc0ba046fa60ba17936b1da285f2952ae441558e7`. 82 archivos/34 JSON; 97 pruebas y siete escenarios BDS pasan. [Evidencia](evidencias/0.1.5/README.md), [guion único](docs/pruebas/PRUEBA_TERRENO_0_1_5.md). No modifica el arte R3 original, UUID ni versiones de Sports. La precarga es un margen para el cliente, no una confirmación de que ya renderizó. Instalación automática a las 23:21 junto a Sports 1.10.50; puerto TCP 19132 abierto y paridad de los 82 archivos comprobada. [Entrega y respaldo](evidencias/0.1.5/entrega_verificada.json).

Entrega conservada: [warland_venue_0.1.4.mcaddon](paquetes/warland_venue_0.1.4.mcaddon), SHA-256 `26fce3b8d10dd79f14de2e2c5d34984c7c5a7c028eae78a238116a1e49a7c85b`. [Evidencia](evidencias/0.1.4/README.md), [lote único](docs/pruebas/PRUEBA_IMPACTO_0_1_4.md). 79 archivos, 34 JSON. Arte R3 original y UUID estables conservados; compilado, paquete, copia aislada sin sonda e instalación coinciden.

Instalada automáticamente el 01/12 a las 22:42 junto a Sports 1.10.49, con respaldo, listener TCP 19132 y carga de scripts comprobados. [Paridad y respaldo](evidencias/0.1.4/entrega_verificada.json). No se abrió PvP regional ni se cambiaron gamerules. El alcance letal es solo el golpe del meteorito, condicionado a preparar su custodia; creativo/espectador mantienen sus reglas nativas. Compatibilidad de partido y muerte de jugador en cliente pendientes.

Entrega conservada: [warland_venue_0.1.3.mcaddon](paquetes/warland_venue_0.1.3.mcaddon), SHA-256 `82a6b7476db07286a347ff959004906c32193e5b95e0db680eb411de9b52071a`. [Evidencia](evidencias/0.1.3/README.md). El vídeo de cámara posterior muestra retorno de perspectiva; fluidez y alcance se revisan en 0.1.4, sin aceptación general atribuida.

Entrega conservada: [warland_venue_0.1.2.mcaddon](paquetes/warland_venue_0.1.2.mcaddon), SHA-256 `d914937dfa6358b61bea8d5979a995679177a3ffef0714146dca38782c40d82f`. [Evidencia](evidencias/0.1.2/README.md). Feedback v2 registró fallo de retorno y mejoras visuales/sonoras; no se considera validada en conjunto.

Entrega conservada: [warland_venue_0.1.1.mcaddon](paquetes/warland_venue_0.1.1.mcaddon), SHA-256 `3090554ec713826ba7cc810e80fc0b8d3e74376a1dadc6b2be3d0bda58e4b83b`. [Regresión y límites](evidencias/0.1.1/README.md).

Entrega anterior conservada: [warland_venue_0.1.0.mcaddon](paquetes/warland_venue_0.1.0.mcaddon). SHA-256: `791bd74c5106053e5101f80e35ad2e778b558d559454846cb3070eac09102411`; [archivo de huella](paquetes/warland_venue_0.1.0.mcaddon.sha256). Un mismo nombre no se reescribe con otro contenido. Las revisiones artísticas R1/R2/R3 no eran versiones de addon.

UUID estables, exclusivos del proyecto:

| Elemento | UUID |
|---|---|
| Cabecera BP | `4c4eb426-3f3f-4c6c-a92b-d94710768b03` |
| Módulo de datos BP | `54012c66-a49a-4474-bcbd-4ef42b1a4dc3` |
| Módulo de script BP | `ac7a4c8e-0b8b-4ab6-8b16-68f5a5ae9927` |
| Cabecera RP | `7f6687b1-c9cd-48c5-a0bb-4ce89992d6c5` |
| Módulo RP | `2c3c886a-a6d4-4b9e-9e01-c130572e2d4b` |

Motor mínimo declarado 1.26.10; servidor ensayado 1.26.62.1; `@minecraft/server` 2.6.0, UI 2.0.0, TypeScript 5.9.3. Tipos fijados en el lockfile. No se promete compatibilidad con versiones de cliente anteriores al mínimo.

Comandos y persistencia: `warland_venue:*`; entidad, bloques, fragmento y partículas: `warland_meteor:*`. Diario fragmentado en dos bancos, esquema 1 para estados anteriores/sin evento y esquema 2 para Formación al impacto anterior, 3 para Despeje al paso, 4 para Relevo fluido de dos pasos y 5 para despeje por grupos. La base y su progreso incremental comparten puntero confirmado; cada lector antiguo rechaza los esquemas posteriores que no puede recuperar. No borrar ni regenerar estado al encontrar corrupción, ni volver al código antiguo con un evento nuevo pendiente. No se modifican UUID ni versiones de Sports/Garra.

[Plan](PLAN_DESARROLLO.md), [resultados exactos](CHANGELOG_PRUEBAS.md), [guion](docs/pruebas/PRUEBA_METEORITO_0_1_0.md) y [evidencias técnicas](evidencias/0.1.0/README.md).
