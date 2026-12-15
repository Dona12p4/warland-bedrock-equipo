# Venue · plan de desarrollo

**Por validar · 0.1.186.** [Emblema estable al acercarse](evidencias/0.1.186/README.md). Elevación fija de 12° y relevo de ancla sin fundido ni doble emblema. Falta validar en cliente.

**Por validar · 0.1.185.** Instalada en el servidor de pruebas el 15/12 a las 02:49. [Emblema en el cielo](evidencias/0.1.185/README.md). Ancla por jugador con dirección al infinito como la estrella de 0.1.181, sin pegarse al borde, alta en el cielo, con aparición suave y emblema por evento; pruebas 1.392/1.392. Falta validar en cliente.

**Por validar · 0.1.184.** Instalada en el servidor de pruebas el 15/12 a las 02:16. [Prueba breve](evidencias/0.1.184/README.md). Guía anclada: marca real fija a 160 bloques o menos y ancla intermedia fija por jugador más lejos, sin seguir al jugador; pruebas 1.393/1.393. Falta validación en cliente.

**Por validar · 0.1.183.** Instalada en el servidor de pruebas el 15/12 a las 01:42. [Prueba breve](evidencias/0.1.183/README.md). Guía unificada para colosos, meteorito, herrero y grieta con emblema propio y distancia en bloques (partículas por jugador, cono de visión, oculta a 30 bloques; emblemas de eventos nuevos de Neon). Incluye la corrección de la Capa de Céfiro en vuelo creativo (sin interferir al volar, ráfaga a 12 ticks, apertura tras 10 ticks de caída).

**Por validar · 0.1.182.** [Prueba breve](evidencias/0.1.182/README.md). Adopta la versión del equipo (WARLAND 0.8.106): estrella fija con cono de visión y oclusión, coloso solo con estrella sobre el cuerpo y lluvia radiante más densa; retira la guía de búsqueda de colosos por decisión del usuario 14/12. Regresión: armas, capa y A3. Instalada en el servidor de pruebas el 14/12 a las 17:44.

**Por validar · 0.1.181.** [Prueba breve](evidencias/0.1.181/README.md). Cambios del equipo (WARLAND 0.8.104, fork 0.1.173) portados, lote 2: estrella de eventos, lluvia radiante, avisos, menú, primera ficha del Bestiario y armaduras. Incluye la 0.1.179 y la 0.1.180. Instalada el 14/12 a las 16:29 en modo autónomo autorizado por el usuario. Venue 0.1.181, Sports 1.10.52 y Experiencias 0.10.1 cargados junto a los 16 BP y 17 RP de WARLAND 0.8.104 del equipo; «Server started» sin errores propios (solo los dos errores de estructuras `warland:atlas_manantial` y `warland:atlas_palma` de WARLAND_BiomesParticles_BP, ajenos). Sin conflictos de alias de comandos. Respaldo `venue/integracion_servidor/respaldos/20261214_162921_39`. SHA `af99ebb12a099c3d8fa4629a4429b17583bc656f9735cf10748875d7636d78d0`.

**Sin paquete · 0.1.180 (incluida en la 0.1.181).** [Prueba breve](evidencias/0.1.180/README.md). Cambios del equipo (WARLAND 0.8.104, fork 0.1.173) portados, lote 1: balance, puerta del End, comandos `warland:venue*`, HUD en El Pasado y guardas. Incluye la A3 de la 0.1.179.

**Sin paquete · 0.1.179 (incluida en la 0.1.181).** [Prueba breve](evidencias/0.1.179/README.md). Recargas conservadas tras reconectar (A3).

**Por validar · 0.1.178.** [Prueba breve](evidencias/0.1.178/README.md). Capa sin remonte.

**Rechazo de diseño (remonte retirado) · 0.1.177.** [Prueba breve](evidencias/0.1.177/README.md). Remonte que sube tras el picado.

**Falla parcial [ind] · 0.1.176.** [Prueba breve](evidencias/0.1.176/README.md). Planeo sin saltos de pose, frenazo real y remonte perceptible.

**Falla [ind] · 0.1.175.** [Prueba breve](evidencias/0.1.175/README.md). Picado y remonte en tercera persona, frenazo y ráfaga.

**Por validar · 0.1.174.** [Prueba breve](evidencias/0.1.174/README.md). Descenso sostenido, frenazo al abrir y ráfaga en creativo.

**Por validar · 0.1.173.** [Prueba breve](evidencias/0.1.173/README.md). Temblor de la Capa en primera persona y controles en creativo.

**Por validar · 0.1.172.** [Prueba breve](evidencias/0.1.172/README.md). Prioridad: temblor de la Capa con `sin pose` y `sin vertical` en primera persona, y presentación de un segundo jugador que llega tarde. Incluye el caso de reconexión A3 para reproducirlo.

**Por validar · 0.1.171.** [Ensayo del Búho](evidencias/0.1.171/README.md). Observar el despegue al agotarse el tiempo, sin estatua ni espera adicional. Con acompañante, contrastar la cámara con la vista libre.

**Por validar · 0.1.170.** [Una ronda en cliente](evidencias/0.1.170/README.md) para comprobar el gesto completo de cada coloso sin marcha superpuesta. Priorizar al Gorila en selva, las mandíbulas del Ciempiés y la recuperación de cámara. Pendiente la separación entre dos observadores.

**Por validar · 0.1.169.** [Una ronda de cinco ensayos](evidencias/0.1.169/README.md). Comprobar el gesto privado al llegar, el relevo del desembarco, el Búho en vuelo, la recuperación de cámara y audio, la despedida natural y la separación del emblema. Pendiente la comprobación en grupo.

**Por validar · 0.1.168.** [Una aproximación al Crustáceo](evidencias/0.1.168/README.md). Confirmar que la columna acompaña al animal al desplazarse, se apaga al acercarse y no aparece en un punto intermedio durante la búsqueda.

**Por validar · 0.1.167.** [Búsqueda de Geoda y salida del Crustáceo](evidencias/0.1.167/README.md). Observar el emblema en vuelo, la presentación al llegar saltando y la devolución de controles al terminar o interrumpir la escena. Comprobar el comportamiento sin rival y el sonido al subir del agua a la piedra.

**Por validar · 0.1.166.** [Recorrido con dos jugadores](evidencias/0.1.166/README.md). Observar dirección desde zonas distintas, legibilidad de los aros, descubrimiento individual y retirada. Probar en selva el margen de marcha bajo hojas. Los resultados simulados se registran aparte.

**Por validar · 0.1.165.** Revisar en cliente la coincidencia entre aviso y contacto del [agarre ampliado](evidencias/0.1.165/README.md) en el ensayo del Búho.

**Por validar · 0.1.164.** [Una pasada de combate](evidencias/0.1.164/README.md) para observar la repetición desde fase I, el ajuste de pareja, la cobertura, la selección de presa y el agarre.

**Por validar · 0.1.163.** El usuario eligió Colosos 2.0 para todos los encuentros nuevos. Un solo modo de prueba, daño doble en frenesí, agarre del Búho y [cuatro mejoras](docs/disenos/colosos_proximas_mejoras.md). Los apartados anteriores por versión reflejan su alcance histórico. [Evidencias y guion](evidencias/0.1.163/README.md).

**Por validar · 0.1.162.** [Correcciones tras Test colosos](evidencias/0.1.162/README.md). Revisar en cliente que se distingan marcha, ataques y fin del rojo. Las reglas de la 0.1.162 reemplazan el umbral y el color persistente de la revisión anterior.

**Por validar · Colosos 2.4 · 0.1.161.** [Frenesí y ruptura de postura](docs/disenos/colosos_frenesi_y_ruptura.md) en las cinco especies, solo en ensayos breves 2.0. [Comprobaciones automáticas](evidencias/0.1.161/README.md) y [guion único](docs/pruebas/colosos_0_1_161.md). Pendientes la lectura de los ojos y gestos, la esquiva, el escudo y el balance en cliente.


**0.1.160 · Por validar.** [Colosos 2.3](docs/disenos/colosos_2_3.md) reúne en una sola entrega la IA, las cinco combinaciones, fase II, balance, presentación y automatización. La [prueba única](docs/pruebas/colosos_0_1_160.md) cubre la percepción de dificultad con Protección IV, la claridad de las señales y la cámara. Quedan pendientes la experiencia [PC] [móvil] y una partida real [multi]. Se conserva el recorrido clásico y no se promueve el ensayo al evento programado.

**0.1.159 · Por validar.** [Colosos y prueba](docs/feedback/colosos_0_1_159.md). Pendiente observar remontada del Búho, separación de Geoda y presión ante ataques repetidos. Comparación multijugador pendiente.

**0.1.158 · Por validar.** [Colosos 2.2](docs/disenos/colosos_2_2.md) · [Prueba única](docs/pruebas/colosos_0_1_158.md). Pendientes registro del golpe en cliente, dificultad con Protección IV, movimiento y HUD. Mantener el recorrido clásico como respaldo.

**0.1.157 · Por validar.** [Ensayo 2.0 de un minuto](docs/pruebas/colosos_0_1_157.md). Música individual en la zona de 100 bloques, cambio de tema en fase II, flanqueo y memoria de ataques de las cinco especies. Daño sin cambios. 0.1.156 quedó en laboratorio.

**0.1.155.** Por validar. [Ensayo corto](docs/pruebas/colosos_0_1_155.md). Pendientes balance, flanqueo y memoria del resto de especies.

**0.1.154.** Por validar. [Ensayo de combate y hitboxes](docs/pruebas/colosos_0_1_154.md). Pendiente afinar en cliente y decidir transiciones de fase por especie.

**0.1.153.** Por validar en PC y móvil. Comprobar ascenso en creativo, dificultad, señal de fase, círculo y cámara. La versión completa conserva el combate anterior. [Prueba](docs/pruebas/fase_ii_0_1_153.md).

**0.1.152 · Por validar.** Comparar las dos modalidades breves, la señal del 50 %, la apertura de contraataque, el reto compartido y los trofeos. El usuario acepta la apariencia de los trofeos R3. Quedan por comprobar en cliente la colocación, el audio, el cambio de fase y el planeo con movimiento reducido. El recorrido completo y el programado conservan el combate clásico hasta aprobación. [Guion de prueba](docs/pruebas/colosos_2_0_0_1_152.md).

**0.1.151 · Por validar.** Probar el Crustáceo con Protección IV y la roca del Gorila durante el vuelo. Queda por medir el combate a más de 32 bloques. [Cambios y prueba](docs/pruebas/combate_0_1_151.md).

**0.1.150 · Por validar.** Comprobar orilla y terraza, retorno de la cámara con Saltar en PC y móvil, reparación con tótem, mensajes de oleada y libros. Sigue aplazado el temblor de planeo en primera persona. [Cambios y prueba](docs/pruebas/experiencia_0_1_150.md).

**0.1.144 · Por validar.** Gorila con tres ataques y recompensa Tótem del Rugido Primordial. Revisar movimiento, gesto FP/TP, control en móvil y Paso del Dosel. [Guion único](docs/pruebas/gorila_totem_0_1_144.md).

**Gorila · En desarrollo.** Revisar las lianas sobre el modelo en [la preview R2](previews/gorila/revision_02/README.md). El usuario eligió el Tótem del Rugido Primordial. Pendiente revisar [el modelo y el gesto en mano secundaria](previews/totem_rugido_primordial/revision_01/README.md).

**0.1.143.** Por validar [ind] [PC] [móvil]. Probar ambas recetas y revisar una nota anterior desde el nuevo libro. [Libros de Venue](docs/pruebas/libro_bestiario_0_1_143.md).

**0.1.142.** Por validar [ind] [multi] [PC] [móvil]. Revisar en el encuentro costero el desbloqueo y la conservación de la nota tras reconectar. [Notas del bestiario](docs/pruebas/notas_del_bestiario_0_1_142.md).

**0.1.141.** Por validar [ind] [PC] [móvil]. Revisar en una pasada las fichas, el retorno a Colosos y los accesos de operador. [Bestiario y menús](docs/pruebas/bestiario_y_menus_0_1_141.md).

**0.1.140.** Por validar [ind] [PC] [móvil]. El jugador sigue viendo temblor en primera persona. Se aplaza el trabajo sobre la capa a petición suya. [Prueba de la vista](docs/pruebas/vista_cefiros_0_1_140.md).

**0.1.139.** Por validar [ind] [PC] [móvil]. Repetir en primera persona el cruce hacia la cascada con un giro y una ráfaga. [Ensayo de movimiento](docs/pruebas/movimiento_cefiros_0_1_139.md).

**0.1.138.** Por validar [ind]. Comparar la ladera durante el mismo cruce en primera persona. [Revisión del vídeo](docs/pruebas/parpadeo_terreno_0_1_138.md).

**0.1.137.** Por validar [ind] [PC] [móvil]. Revisar en supervivencia el anclaje al suelo, el planeo en primera persona y la reparación con experiencia. [Prueba de movilidad](docs/pruebas/movilidad_0_1_137.md).

**0.1.136.** Por validar [ind] [PC] [móvil]. Probar un salto corto, uno mantenido y un segundo toque en el aire. Revisar la postura de perfil. [Prueba de salto y postura](docs/pruebas/salto_y_postura_0_1_136.md).

**0.1.135.** Por validar [ind] [PC] [móvil]. En un vuelo, revisar la transición de planeo a batida, un viraje y una ráfaga en tercera persona. [Vídeo y prueba](docs/pruebas/alas_del_buho_0_1_135.md).

**0.1.134.** Por validar [PC] [móvil]. Repetir el picado y la remontada del vídeo en supervivencia y revisar en tercera persona los cambios de postura. [Prueba de vuelo](docs/pruebas/vuelo_del_buho_0_1_134.md).

**0.1.133.** Por validar [PC] [móvil]. Revisar desde una cornisa el paso del picado a la remontada y la ráfaga voluntaria. [Prueba del planeo](docs/pruebas/capa_planeo_0_1_133.md).

**0.1.132.** Por validar [PC] [móvil]. Repetir un picado y una remontada y comprobar el gesto largo en pantalla táctil. [Prueba del vuelo](docs/pruebas/alas_nativas_0_1_132.md).

**0.1.131.** Por validar [PC] [móvil]. Revisar planeo continuo al soltar y plegado tras la última carga. [Prueba de vuelo](docs/pruebas/planeo_por_toques_0_1_131.md).

**0.1.130.** Por validar [PC] [móvil]. Probar el doble toque, el planeo en caída y el impulso agachado. [Guion de vuelo](docs/pruebas/vuelo_creativo_0_1_129.md#01130--alas-en-creativo).

**0.1.129.** Por validar [PC] [móvil]. Ascender en creativo con la capa en el pecho y en la mochila. [Prueba del ascenso](docs/pruebas/vuelo_creativo_0_1_129.md).

**0.1.128.** **Por validar [PC] [móvil].** Usar el mismo recorrido de vuelo y combate de la 0.1.127, incluyendo dos impactos a distancia para provocar la Andanada. [Prueba del lote](docs/pruebas/capa_y_combate_del_buho_0_1_127.md#01128--respuesta-al-arco).

**0.1.127 · Por validar [PC] [móvil].** Pendientes la transición de ráfaga a planeo, los dos impulsos con la capa encantada y el daño con el equipo habitual. [Guion del lote](docs/pruebas/capa_y_combate_del_buho_0_1_127.md).

**0.1.126 · Búho y capa · Por validar [PC] [móvil].** R3 del búho y R2 de la capa integradas. Pendientes el anclaje en cliente, la altura de la ráfaga y el control táctil. [Guion y evidencia](docs/pruebas/buho_y_capa_0_1_126.md).

**Capa de los Céfiros · R2 · Por validar.** Pendiente revisar la apertura con el anclaje dorsal corregido. [Estudio R2](previews/capa_cefiros/revision_02/README.md).

**Capa de los Céfiros · Por validar.** Pendiente revisar la transformación de capa a alas y la ráfaga ascendente sobre el jugador. [Estudio R1](previews/capa_cefiros/revision_01/README.md).

**Búho Áureo del Páramo · R3 · Por validar.** Pendiente la aprobación visual de la mirada y de la flexión de las alas. [Comparación y batida](previews/buho_aureo/revision_03/README.md).

**Búho Áureo del Páramo · Revisión visual 02 · Por validar.** Pendiente revisar la cara inferior del ala, la forma del pecho y los tres ataques. [Estudio R2](previews/buho_aureo/revision_02/README.md).

**Búho Áureo del Páramo · Preview en desarrollo.** R1 pendiente de aprobación visual. Incluye el ciclo de vuelo y los tres ataques propuestos. [Estudio R1](previews/buho_aureo/revision_01/README.md).

**0.1.125 · Pinza en primera persona [ind].** El jugador da por buena la orientación corregida. Ya había confirmado el uso del gancho con y sin encantamientos y la aplicación de los libros. [Prueba de orientación](docs/pruebas/gancho_libros_0_1_124.md#orientaci%C3%B3n-de-la-pinza--01125).

**0.1.124 · Gancho · Por validar [ind] [PC] [móvil].** Pendiente repetir la subida a hojas del vídeo y enlazar dos lanzamientos con el carrete encantado. [Gancho y libros](docs/pruebas/gancho_libros_0_1_124.md).

**0.1.123 · Costa · Por validar [ind].** El jugador comunica mejora del movimiento y conformidad con el daño actual. Pendientes el uso del gancho en cliente, la nueva muda y el chorro de salmuera. [Prueba del gancho y la muda](docs/pruebas/gancho_y_muda_0_1_123.md).

**0.1.122 · Corrección de la costa · Por validar [ind] [PC] [móvil].** Pendiente observar dos desembarcos seguidos y la marcha al atravesar un escalón de playa. [Prueba y evidencia](docs/pruebas/crustaceo_orilla_0_1_122.md).

**0.1.121 · Costa · Por validar [ind] [PC] [móvil].** Pendientes pasada visual, esquiva y recorrido del gancho en cliente. [Uso y prueba](docs/pruebas/crustaceo_y_gancho_0_1_121.md).

**0.1.120 · Parcelas de grieta · Por validar [ind].** Dos previsualizaciones con contorno y salida observadas en cliente. Pendientes entrada, regreso y retirada en esa pasada. [Detalle y evidencia](docs/pruebas/grieta_terreno_0_1_120.md).

**0.1.119 · Parcelas del herrero y la grieta · Por validar [ind].** Pendiente repetir en cliente el escalón de césped, la zona de pizarra y una alternativa junto a un cofre. [Detalle y prueba breve](docs/pruebas/terreno_de_parcelas_0_1_119.md).

**0.1.118 · Vista previa de ubicación · Por validar [ind].** Revisar el contorno, la salida y una confirmación desde el cliente. El coloso de costa continúa como propuesta. [Uso y prueba](docs/pruebas/vista_de_parcela_0_1_118.md).

**0.1.117 · Grietas programables · Por validar [ind].** Probar el ensayo de un minuto y la vuelta a apertura manual desde el menú. [Uso y prueba](docs/pruebas/grietas_programadas_0_1_117.md).

**0.1.116 · Por validar [ind].** Revisar el agarre en ambas perspectivas, el foco de los botones y la dirección del paso de hoja. [Captura, modelo, animación y prueba](docs/pruebas/agenda_0_1_116.md).

**0.1.115 · Agenda de jugadores · Por validar.** Siguen como propuestas la vista previa de parcela y el tercer coloso de costa. [Alcance, coste y primera prueba de las tres ideas](docs/disenos/agenda_terreno_y_coloso_costero.md).

**0.1.114 · Por validar [ind].** Probar una visita del herrero junto a un cofre y una grieta en pendiente con ida, vuelta y retirada. [Recorrido único y resultados de servidor](docs/pruebas/colocacion_y_rendimiento_0_1_114.md).


**0.1.113 · Mejora directa [ind] · Pasa.** El jugador confirmó la subida a II de una pieza con nivel I al usar otro libro I del mismo encantamiento. [Uso y prueba breve](docs/pruebas/mejora_encantamiento_0_1_113.md).

**0.1.112 · Armaduras propias [ind] · Pasa.** El jugador confirmó nombre, desgaste y coexistencia con encantamientos vanilla. Brillo adicional de piezas con solo encantamiento Warland: descartado por el usuario. La interfaz anterior de los cofres continúa como elección del jugador. [Prueba y alcance](docs/pruebas/libros_equipo_propio_0_1_112.md).

**0.1.110 · Por validar.** Probar gesto del libro, datos de yunque y dos cofres nativos con dueños distintos. El uso de equipo personal, la custodia del cofre final y el cierre regional siguen pendientes. [Guion único y evidencia](docs/pruebas/libros_y_cofres_estables_0_1_110.md).

**0.1.109 · Reparación con núcleo · Hecho [ind].** El jugador la probó y la aprobó. La fusión de libros de Warland en las ranuras nativas sigue en pausa. [Detalle y prueba](docs/feedback/grieta_0_1_109.md).

**0.1.108 · Por validar [ind] [multi].** Probar los tres trabajos con libros, la reparación y las habilidades en el cliente. El piloto de cofre nativo queda suspendido hasta nuevo aviso. [Uso y prueba](docs/feedback/grieta_0_1_108.md).

**0.1.107 · Por validar [ind] [multi].** Revisar la ventana de los cofres y la duración del duelo en una pasada. Sigue la fusión de libros de Warland y el uso del núcleo de reparación en el yunque. [Detalle y prueba](docs/feedback/grieta_0_1_107.md).

**0.1.106 · Por validar.** Comprobar en cliente el cobro de ambos cofres ocultos. La aplicación en yunque del núcleo de reparación y de los tres libros personalizados sigue pendiente. [Tabla y prueba](docs/feedback/grieta_0_1_106.md).

**0.1.105 · Por validar [ind] [multi].** Probar el cofre al ganar, el reintento con inventario lleno y el retorno al vencer los 30 s. El siguiente hito previsto es el uso del núcleo y los libros especiales en el yunque. [Guion y tabla de botín](docs/feedback/grieta_0_1_105.md).

**0.1.104 · Por validar.** Comprobar en una defensa los gestos de las criaturas, la entrada del Heraldo y la dificultad con el equipo habitual. El siguiente hito previsto sigue siendo la elegibilidad y el cofre individual. [Guion y evidencia](docs/feedback/grieta_0_1_104.md).

**0.1.103 · Por validar.** Revisar en cliente la cámara del Heraldo, las señales de ataque, el balance y los seis modelos. Después quedan el cofre individual y su elegibilidad. [Guion y evidencia](docs/feedback/grieta_0_1_103.md).

**0.1.102 · Por validar.** El jugador sobrevivió a la tercera oleada y acepta su dificultad. Probar la primera aparición del Heraldo, el tajo y la victoria. Después quedan el cofre individual y su elegibilidad. [Recorrido y prueba](docs/feedback/grieta_0_1_102.md).

**0.1.101 · Por validar.** Comprobar en una defensa completa si los 30 PV por victoria de oleada dan margen para llegar a los Rompedores. [Prueba del lote](docs/feedback/grieta_0_1_101.md).

**0.1.100 · Por validar.** Comprobar en cliente el margen que dejan los 100 PV por oleada en una defensa consecutiva. [Detalle y prueba](docs/feedback/grieta_0_1_100.md).

**0.1.99 · Por validar.** Probar el daño reducido de los Rompedores y la recuperación del núcleo. Los seis diseños de las oleadas tienen aprobación visual y su integración queda pendiente. [Detalle y prueba](docs/feedback/grieta_0_1_99.md).

**0.1.98 · Por validar.** Probar el gesto en cliente y si la recuperación permite aprovechar los respiros antes de los Rompedores. [Detalle y prueba](docs/feedback/grieta_0_1_98.md).

**0.1.97 · Por validar.** Probar el ritmo por número de defensores y la tercera oleada, Rompedores de Obsidiana. La siguiente oleada prevista es la del Heraldo. [Criaturas, ritmo y guion de prueba](docs/feedback/grieta_0_1_97.md).

**0.1.96 · Por validar.** Probar la transición y los flancos de la segunda oleada. El siguiente lote corresponde a los Rompedores de Obsidiana de la tercera oleada. La pechera R4 del Heraldo del Eclipse quedó aprobada en la vista de estudio. [Guion del lote](docs/feedback/grieta_0_1_96.md) · [Preview R4](previews/heraldo_del_eclipse/revision_04/README.md).

**0.1.95 · Por validar.** En una visita, escuchar la aproximación y el cruce y recorrer la nueva estancia del cofre oeste. [Detalle y prueba](docs/feedback/grieta_0_1_95.md).

**0.1.94 · Por validar.** Comprobar en una visita el portal desde el borde, los escalones del altar y si las pistas permiten descubrir los dos cofres. [Guion y evidencia](docs/feedback/grieta_0_1_94.md).

**0.1.93 · Por validar.** Recorrer la galería desde ambos descansillos y comprobar en cliente el salto cinético y la lectura del núcleo. [Recorrido y prueba](docs/feedback/grieta_0_1_93.md).

**0.1.92 · Por validar.** Revisar navegación en Desarrollo y edición del calendario de colosos en el cliente. [Ajustes y prueba](docs/feedback/programacion_0_1_92.md).

**0.1.91 · Por validar.** El usuario aprobó el portal en el suelo y autorizó construir la cámara. Revisar lectura de la fisura, recorridos, salto y defensa. Después vienen las oleadas 2–4, el PvP exterior, el cofre individual y la progresión de encantamientos. [Guion único](docs/feedback/grietas_0_1_91.md).

**Grietas del Vacío · portal R4 · Por validar.** La abertura queda enteramente en el suelo. [Vista desde la orilla](previews/grietas_del_vacio/revision_04/lateral.jpg).

**Grietas del Vacío · portal R3 · Por validar.** Revisar la lectura de la abertura desde el terreno y de perfil. [Vista de estudio](previews/grietas_del_vacio/revision_03/README.md).

**Grietas del Vacío · R2 · Por validar.** Revisión visual del cráter, bóveda, ambas escaleras, pasarela rota y dos cámaras ocultas. [Ver arquitectura R2](previews/grietas_del_vacio/revision_02/README.md).

**Grietas del Vacío · estudio R1 · Por validar.** Revisión del portal, las galerías y la defensa del núcleo antes de integrar en Minecraft. Control aprobado para Impulso Cinético I–II: saltar mientras se esprinta. [Recorrido y vistas](previews/grietas_del_vacio/revision_01/README.md).

**0.1.90 · Por validar.** Comprobar en una pasada forja, descripción, ajuste de los conjuntos, bendición, daño según iluminación y cambios de las armas. [Detalle y prueba breve](docs/feedback/equipo_astral_0_1_90.md).

**0.1.89 · Por validar.** Revisar descripción y armas. Las armaduras de Luz y Oscuridad están en estudio visual y requieren aprobación antes de la integración. [Vistas R1](previews/armaduras_astrales/revision_01/README.md).

**0.1.88 · Por validar.** Comparar martillo, báculo y espada de netherita en duelo, y los bonos de las dos armaduras. Probar los cuatro ataques con Protección IV en supervivencia durante una visita corta. [Mediciones y prueba breve](docs/feedback/colosos_proteccion_iv_0_1_88.md).

**0.1.87 · Por validar.** Revisar la intensidad de los cuatro ataques de los colosos y el cruce de Geoda y Quitina en supervivencia. La comprobación regional entre dos miembros sigue pendiente. [Balance, medidas y prueba breve](docs/feedback/balance_colosos_0_1_87.md).

**0.1.86 · Por validar.** Daño del equipo confirmado por el jugador en 0.1.85 [ind]. Queda comprobar la vista trasera y su devolución al emerger, junto con la retirada de las dos recetas antiguas. [Vídeo, cambios y prueba breve](docs/feedback/equipo_colosos_0_1_86.md).

**0.1.85 · Por validar.** El jugador aprueba el aspecto de la armadura de Quitina en 0.1.84. Queda revisar en cliente la cubierta de Geoda, ambos gestos, el daño sobre criaturas libres y la lectura de los ocho materiales. [Revisión de los dos vídeos y prueba breve](docs/feedback/equipo_colosos_0_1_85.md).

**Equipo de los colosos · 0.1.84 · Por validar.** El jugador aprobó la vista de estudio de ambos conjuntos. Siguiente paso en cliente: ajuste y animaciones en primera y tercera persona, habilidades y forja. [Guion único](docs/feedback/equipo_colosos_0_1_84.md).

**Equipo de los colosos · Quitina R4 · Por validar.** Cierre revisado en estudio. La siguiente comprobación es equipar las cuatro piezas en Bedrock tras aprobar la preview. [Vistas del conjunto](previews/equipo_colosos/revision_04/README.md).

**Equipo de los colosos · R3 por revisar.** Revisar el agarre durante la recuperación y las botas de quitina en movimiento antes de la integración. [Vídeo y comparación](previews/equipo_colosos/revision_03/README.md).

**Equipo de los colosos · R2 por revisar.** El siguiente paso es aprobar el ajuste de las piernas, los talones y las dos armas en mano antes de la integración. [Vista de estudio](previews/equipo_colosos/revision_02/README.md).

**Equipo de los colosos · Diseño en revisión.** Revisar armaduras, tamaño y agarre de ambas armas, habilidades e iconos de lingote. Después de la aprobación visual corresponde resolver las recetas de aleación y el uso de los refinados existentes antes de llevar estas piezas a la forja. [Estudio R1](previews/equipo_colosos/revision_01/README.md).

**0.1.83 · Por validar en cliente.** Los cuatro movimientos y las partículas de estudio recibieron aprobación. El jugador observó el desplome y el mortero de la geoda [ind]. Del ciempiés quedan el ensayo del latigazo y la confirmación de la emboscada en cliente. El PvP regional sigue pendiente de una sesión con dos jugadores. [Guion](docs/feedback/colosos_0_1_83.md).

**0.1.82 · Por validar en cliente.** Probar el daño de la pisada y la mordida en supervivencia y observar las caderas de la geoda. Después, preparar una vista de estudio por ataque nuevo y esperar la revisión del usuario. El PvP con dos jugadores queda aplazado a petición suya. [Prueba y evidencia](docs/feedback/colosos_0_1_82.md).

**0.1.81 · Por validar en cliente.** Observar la marcha suavizada de ambas criaturas en una ladera. Después corresponde revisar la regla regional y probar el aura PvP móvil con dos jugadores. [Evidencia y prueba breve](docs/feedback/colosos_0_1_81.md).

**0.1.80 · Apoyo en pendientes. Por validar en cliente.** Queda observar el paso del ciempiés por una cresta y a la geoda de costado en una ladera. [Evidencia y prueba breve](docs/feedback/colosos_0_1_80.md).

**0.1.79 · Marcha de los colosos en ladera. Por validar en cliente.** Alto horno confirmado por el jugador [ind]. Queda una pasada individual para observar una subida y una bajada con ambas especies. [Guion y evidencia](docs/feedback/colosos_0_1_79.md).

**0.1.78 · Colosos.** Pausas durante las acciones, comprobación de toda la huella al avanzar y petrificación por columnas en ladera. Por validar en cliente. [Grabación y prueba breve](docs/feedback/colosos_0_1_78.md).

**0.1.77 · Marcha, combate y alto horno.** Ciempiés R5 y Geoda R8. El modo corto apunta a 96 bloques y 500 de vida, el completo a 900 bloques y 3000 de vida. Cada lote sale después de una sacudida. Por validar visualmente en cliente. [Cambios y prueba breve](docs/feedback/colosos_0_1_77.md).

**0.1.76 · Invocación de colosos.** El operador puede llamar a ambas criaturas en cualquier bioma del Overworld. Se buscan sitios secos alrededor del jugador, considerando el tamaño de la criatura. Por validar en cliente. [Prueba y evidencia](docs/feedback/invocacion_colosos_0_1_76.md).

**0.1.75 · Colosos errantes.** Ciempiés R4 y Coloso R7 en Minecraft, con pruebas cortas de operador y aparición automática apagada. Revisión en cliente pendiente. [Prueba de los dos recorridos](docs/feedback/colosos_errantes_0_1_75.md).

**Antecedente: 0.1.74 · Visitas del Herrero y programación.** Visitas ON para este lote; automatismos OFF hasta configurarlos desde Desarrollo. Cupos de 2, santuario, recuperación guiada y prueba de 3 minutos. **Por validar** en cliente. [Guion único](docs/feedback/visitas_herrero_0_1_74.md).

**Prioridad del usuario (4 de diciembre):** detener los ajustes visuales de Dagas por el momento y preparar el Herrero Nómada. [Preview de NPC y campamento R1](previews/herrero/revision_01/README.md): dimensiones y distribución aceptadas; R5/0.1.69 aceptado por el usuario; compras personales de las cuatro armas con miembro aceptadas en 0.1.73 [ind][PC]. Armaduras fuera de alcance. No cambia el estado de validación de Dagas ni cierra A2/Hito 0A.

**0.1.73 · Forja con materiales propios para todos.** Apertura autorizada por el usuario tras probar nombres, encantamientos y blaze con operador [ind][PC]. Cada receta mantiene 2 polvos de blaze y una confirmación. Muestras gratuitas y administración siguen reservadas a operadores. Cuatro compras como miembro Pasa [ind][PC]; A2 sigue En desarrollo por recuperación de Player pendiente. [Resultado y prueba breve](docs/feedback/forja_publica_0_1_73.md).

[Revisión de lo pendiente del Herrero](docs/feedback/cierre_herrero_0_1_73.md).

**Siguiente paso:** revisión individual 0.1.74 completada con alcance documentado: cancelación, inventario lleno, recuperación de Arco con Player real tras conflicto, Lanza gastada y respaldo manual observados [ind][PC]. No repetir compras básicas. Puede iniciarse el diseño del siguiente evento sin cerrar A2/Hito 0A. Pendientes: santuario entre dos jugadores, simultaneidad/móvil y negativos específicos; la búsqueda solo ha mostrado rechazos conservadores en terreno natural, revisar su selección antes de otra ronda humana. [Informe actualizado](evidencias/0.1.74/revision_prueba_forja_02/README.md).

**Resultados confirmados [ind]:** ataque al aire/primer impacto0.1.52, gasto y espera tras cambiar de arma, transferencia de Irrompibilidad/Filo en Lanza/Guadaña. **Incidencia A3:** reconectar durante habilidad reinició la recarga completa; corrección en 0.1.179 (barra reaplicada con el restante), pendiente de validar en cliente. Dispositivo/niveles no especificados en estos reportes. No declarar Hecho.

**Incidencia anterior 0.1.49:** `cleanup-target` corregido, servidor recuperado y estado libre verificado. Reintento de meteorito/limpieza en cliente Por validar. [Informe](docs/feedback/incidencia_cleanup_target_0_1_49.md). No se inicia Arco/Dagas con esta corrección.

**Antecedente de armas 0.1.48:** Caída Lenta ajustada a 1,5 s. El usuario confirma ahora que ambas armas funcionan bien en móvil; no individualiza mediciones de duración ni casos negativos. Mantener los subcasos específicos no confirmados como Por validar. [Prueba breve](docs/feedback/revision_armas_0_1_48.md). Los subcasos anteriores no confirmados siguen pendientes.

**Decisión expresa:** siempre pagar los dos corazones rojos; con Absorción usar reacción alternativa y conservar los dorados. Coste 4×1 HP cada 4 ticks, carga 5 s tras completar y recarga 14 s desde inicio. Pulso vertical 1,0, sin daño directo. Estados: Por hacer / En desarrollo / Por validar / Hecho. Solo el usuario declara Hecho.

**Pendientes conservados, sin prioridad visual ahora:** revisar Dagas en cliente y probar el escudo con dos jugadores antes de habilitar la pasiva. Resolver también la incidencia de reconexión de la primera pareja. A2 permite compras personales para todos desde 0.1.73 por decisión expresa. Persistencia de Player e Hito0A siguen pendientes; santuario 0.1.74 implementado y Por validar.

**Decisión vigente: la formación 0.1.12 es oficial.** El usuario autorizó retirar los interruptores de versiones. La 0.1.15 integra también Empuje como obligatorio. Quedan Evento, Duración reducida, Cámara y Diagnóstico. Los eventos persistidos mantienen su recuperación anterior. [Alcance](docs/disenos/correcciones_0_1_15.md).

**Antecedente 0.1.27: crafteo, refinado y apariencia aceptados [ind].** Cuatro materiales astrales y cuatro recetas integrados; 442 pruebas, seis casos de cocción/estaciones y reinicio nativo pasan. 129 archivos iguales entre paquete y servidores. [Evidencia](evidencias/0.1.27/README.md).

**Fractura y asentamiento:** la masa principal se ajusta mediante ubicación/recorte, sin pilares de relleno. Los 24 núcleos mantienen su identidad y pueden cambiar de posición dentro de la roca conservada. El polvo antecede al cambio de silueta, con emisiones finitas. [Corrección aprobada](docs/disenos/correcciones_asentamiento_0_1_19.md). El usuario acepta el ciclo visual, minado y limpieza de 0.1.20. Hito 0A sigue pendiente; la revisión estética y la reconexión con lingotes no acreditan inventario al morir. [Resultado](docs/feedback/revision_feedback_0_1_20.md).

**Resultado vigente:** usuario acepta los lingotes en «Testing new ore». [Resultados](PRUEBA_LINGOTES_0_1_27.md). Reconexión personal confirmada por reporte directo [ind]; casos del guion aceptados. Lingotes aceptados en el alcance probado; Hito 0A sigue pendiente y no queda validado por reconexión.

**Prioridad nueva aprobada:** base común de combate/forja segura y Lanza Astral + Guadaña del Vacío; Arco/Dagas posteriores. **Última instrucción:** corregir vídeos de primera pareja y permitir atacar como vanilla, incluidos animales, mascotas y jugadores. Correcciones en 0.1.29, pendientes de cliente. [Decisiones consolidadas](armas_de_luz_y_oscuridad.md) · [Plan técnico](docs/disenos/diseno_base_combate_forja.md) · [Guion futuro](docs/pruebas/PRUEBA_ARMAS_A.md). Los parámetros recomendados que no decidió el usuario están señalados como propuestas. Entrega coherente de laboratorio: 0.1.53; Arco añadido por autorización posterior.

| Hito | Esfuerzo | Estado | Evidencia / pendiente |
|---|---|---|---|
| A0 · planificación de armas | Medio | Por validar | Documentación preparada; esta etiqueta no implica código. Revisión de parámetros reales pendientes antes de iniciar las partes dependientes. |
| A1 · capacidades nativas y filtro común | Alto | Por validar | Golpes nativos sin lista de objetivos; activas respetan protecciones generales. Prueba contra animales/mascotas/jugadores pendiente; Hito 0A regional independiente. |
| A2 · forja segura y recuperación | Alto | En desarrollo | Laboratorio con muestras implementado; prevalidación y rechazo conservador comprobados técnicamente. Cliente confirma transferencia Irrompibilidad/Filo en ambas armas [ind]. 0.1.73: compras personales abiertas a todos; nombres, encantamientos y blaze aceptados en operador [ind][PC]. Seis parciales nativos recuperados y cuatro SIGKILL con estado anterior completo; 0.1.74: recuperación con Player real y conflicto de Arco resuelto observados [ind][PC]; quedan negativos y concurrencia. Cuatro compras sin OP Pasa [ind][PC]. |
| A3 · recargas persistentes y costes | Medio | Por validar | DP por jugador/habilidad; Luz paga12 de durabilidad; Guadaña drena4×1HP; abortos, coste y persistencia comprobados técnicamente. Cliente: reconexión reiniciaba la recarga completa; corrección en 0.1.179, pendiente de validar en cliente. |
| A4 · primera pareja | Alto | Por validar | Lanza nativa +1,5 / pulso12s; Guadaña barrido3 / Wither principal / recarga14s. Valores completos en especificación. |
| A5 · arte y Herrero de laboratorio | Medio | Por validar | Lanza R6 aceptada visualmente [ind]; Guadaña R20: postura aceptada [ind]; fluidez FP0.1.44 Pasa [ind], intacta en0.1.45; TP0.1.45 aceptada [ind]; HUD y cadencia contra objetivos0.1.51 Pasa [ind]; ampliación al aire0.1.52 Pasa [ind]; subcasos específicos no confirmados pendientes. Otras validaciones de cliente permanecen pendientes. |
| A6 · entrega y lote humano | Medio | Por validar | MVP coherente A1–A5, paquete/compilado iguales, guion único PC/móvil y negativos multijugador. |
| A7a · Arco de Horizonte | Alto | Por validar | Habilidades y forja con encantamientos aceptadas [ind] en0.1.53. Aspecto0.1.54 Pasa [ind]. Solo quedan subcasos no confirmados; ningún hito Hecho. |
| A7b · Dagas de Sombra | Alto | En desarrollo | Visibilidad R6 Pasa [ind][PC]. Ataque visual R9 Falla en Arma actualizado (sale del encuadre). R10/0.1.65: fase suave compartida y corte más alto, Por validar. Reposos y dash conservados. Escudo Por hacer. [Guion](docs/feedback/dagas_animacion_0_1_65.md). |
| Lingotes astrales, brutos y refinados | Medio | Por validar | Pasa [ind] crafteo, refinado, apariencia y negativa breve de horno en vídeo aceptado. Reconexión personal Pasa por reporte directo [ind]. Casos del guion aceptados; estado formal se conserva hasta declaración de Hecho del usuario. Primera pareja en hitos A; no presente en 0.1.27. |
| Impacto por grupos | Alto | Por validar | 0.1.17 conserva planes y esquema 5; preparación con menos consultas. 384 pruebas, siete escenarios y cinco sondas pasan; coste mediano en 49 grupos: 30→23 ms, duración total sin mejora uniforme. |
| Destello negro del relevo | Medio | Por validar | 0.1.16 reproduce el fallo en tres escenas. 0.1.17 instalada: origen compensado fuera de roca y selector material corregido. Usuario acepta nocturno 0.1.17 para los casos mostrados; sin hito Hecho. |
| Materiales R9 | Bajo | Por validar | Integración aprobada en 0.1.21; tiles 16, atlas 512 y fragmento transparente. Forma y mecánicas conservadas. |
| Recuperación acuática: pared de fixture | Medio | Por hacer | Diferencia de volumen tras rollback bajo agua, reproducida también en0.1.23. Causa pendiente; no atribuida a texturas/humo. [Incidencia](docs/feedback/incidencia_recuperacion_agua_0_1_23.md). |
| Presentación0.1.25 | Medio | Por validar | Usuario acepta resto de muestra0.1.24 [ind]. Pendiente estela ampliada y retirada de nube tardía. |
| Plantas marinas y agua durante formación | Medio | Por validar | 0.1.26 registra agua secundaria, admite cambios naturales del kelp e inundación tras despeje confirmado y corrige Error: phase. Pruebas técnicas y recuperación del servidor documentadas; usuario reporta que funciona en «resultados». Alcance por reporte, sin inferir validación universal ni dispositivo. [Corrección](docs/feedback/correcciones_agua_y_registro_0_1_26.md). |
| Cuerpo fracturado R8 | Medio | Por validar | Forma 0.1.19 conservada en 0.1.20; polvo centrado y flash compacto. 419 pruebas y sonda focal pasan. Usuario acepta visual/minado/limpieza de la muestra [ind]; otros clientes y situaciones pendientes, sin hito Hecho. |
| Material y lectura del mineral | Medio | Por validar | Atlas/modelo R6 de entidad intactos; cuerpo nuevo reserva señal lila a 24 núcleos. Corteza derivada de las placas R6, sin falsas vetas. Vista de estudio R7 disponible; cliente pendiente. |
| Despeje y relevo oficial | Alto | Por validar | Dos pasos persistidos, sin sólidos durante descenso; cuerpo tras pose asentada. Retorno normal al confirmar relevo, con fundido breve. 330 pruebas y 15 escenarios BDS pasan; revisión humana pendiente. |
| Ocupantes, audio y caída 0.1.15 | Medio | Por validar | 354 pruebas y ocho escenarios BDS pasan; paquete instalado. [Diseño](docs/disenos/correcciones_0_1_15.md). |
| Confirmación del despeje 0.1.14 | Medio | Por validar | 338 pruebas y cuatro escenas nativas pasan; mismos planes y protección. Formación 16–21% más corta en los ensayos. No equivale a FPS ni elimina pausas del descenso. [Evidencia](evidencias/0.1.14/README.md). |
| 0A · capacidades e inventario | Alto | En desarrollo | Custodia nativa del golpe propio implementada en 0.1.4, con once regresiones y sonda de ContainerSlot; muerte/respawn de jugador, equipo, tótem, shulker y limpieza de flags necesitan cliente real. No equivale a custodia regional. Puerta de producción cerrada. |
| 0 · marco mínimo y persistencia | Alto | Por validar | Registro, activación manual, estado, recarga, limpieza e interruptores en 0.1.0. Programación semanal reservada, aún no implementada ni activada. |
| 1 · candidato de laboratorio | Alto | Por validar | R3, cuerpo adaptado, 24 núcleos, sello, cancelación y limpieza. Resultados humanos parciales en 0.1.1; aceptación de presentación/distancia de 0.1.7. Formación, regreso breve y aspecto 0.1.12 pendientes; daño con Player e inventario siguen abiertos. [Guion actual](PRUEBA_VISUAL_0_1_12.md). |
| 2 · compatibilidad y actualización | Medio | Por validar | Instalación conjunta solicitada; despliegue por paquetes inmutables. Carga BDS comprobable; partido + evento y cliente móvil pendientes. |
| 3 · MVP PvP con muerte e inventario | Alto | Por hacer | Depende de superar 0A con aprobación del usuario. No sustituido por derrota simulada. |
| 4 · selección de producción / cuota | Alto | Por hacer | Regiones y exclusiones reales pendientes. Tope aprobado de dos meteoritos semanales; no aplicado en laboratorio. |
| Adaptación del terreno | Alto | Por validar | 0.1.19 ajusta ubicación/recorte de R8 en pendientes, conservando fragmentos apoyados; conserva el cráter desde 0.1.12: cráter según superficie local, radio 7/profundidad hasta 3; La ruta oficial conserva masa conectada y corredor rotado, borde seco y copas acotadas. 24 núcleos, destrucción permanente y líquidos. La ruta oficial permite materiales ordinarios; mantiene contenedores/datos no recuperables protegidos. No hay interruptores de variantes; las rutas antiguas solo permanecen para registros existentes. |
| Lanzamiento aleatorio de prueba | Medio | Por validar | 128–256 del más cercano y mínimo 128 de todos; una escena temporal y un impacto. Distancia aceptada por el usuario. Sondeo base de 5.292 lecturas; copas añaden muestras limitadas. La medición 17,229→8,467 s corresponde a 0.1.8, sin carga inicial; no se atribuye al lote actual. Programación por intervalo disponible en 0.1.74, inicialmente OFF; sin cuota semanal de producción. |
| Visitas, cupos, santuario y calendario | Alto | Por validar | 0.1.74: recuperación guiada, 2 compras/visita, santuario 15 bloques, visita corta 3 min; programación por menú para Herrero y meteorito. 686 pruebas y cuatro fases BDS aisladas pasan; Player/multijugador/móvil pendientes. |
| Armaduras astrales | Alto | En desarrollo | Vistas R1 pendientes de aprobación. |


V3 queda oficial por autorización expresa: no hay interruptores V2/V3 ni activación personal. Los eventos persistidos anteriores conservan su variante. Cámara ON de origen y empuje obligatorio; evento/reducido/diagnóstico OFF en mundo nuevo. Terreno adaptable, Cráter adaptable, Formación al impacto, Despeje al paso y Relevo fluido integrados oficialmente, sin interruptores. Excavación tampoco requiere una segunda activación; Evento continúa siendo el control de nuevos inicios. Esquema 5 para grupos; conserva 4 para relevo en dos pasos, 3 para corredor anterior y 2 para formación anterior; no bajar de versión con un evento nuevo pendiente. Sondeo/limpieza/legacy 32 operaciones lógicas; despeje nuevo hasta 640 y una llamada de hasta 64 posiciones por evento/tick; formación sólida actual 160 y hasta 16 destinos por tick, con ocho destinos de base y margen de 3 ms después de la tanda base para trabajo adicional; formación previa 96/8. No se marca ningún hito Hecho.

Antecedentes de la revisión estética solicitada por el usuario — lectura de corteza/mineral acorde con Minecraft y Fragmento astral inspirado en fragmento de eco. [R9 integrada para probar](previews/meteorito/revision_09/README.md), tras aprobación expresa de la lámina. R9 aceptada en la muestra; el usuario solicita más brillo, aplicado en0.1.22. Caída0.1.23 aceptada en la muestra. Prioridad0.1.24: recuperar roca0.1.21, brillo sólo en grietas y cobertura de humo anticipada; percepción pendiente. La forma y mecánicas 0.1.20 permanecen; ciclo visual/minado/limpieza aceptado. Hito 0A queda en espera por este cambio de prioridad; ningún hito Hecho.

Colaboración: por instrucción del usuario, usar como máximo dos subagentes en las tareas siguientes.

## Ítems ambiguos

Resultados 01/12: tabla y relato discrepan en 10, 11, 15–17; el 13 describe desconexión, no reinicio. Se conservan ambos en [changelog](CHANGELOG_PRUEBAS.md), sin asignar aprobación no aportada. Faltan versión/modelo móvil y algunos avisos literales. Estas son dudas de evidencia, no bloqueos para corregir presentación.

Los pendientes específicos de armas están concentrados en [Ítems ambiguos y parámetros por cerrar](docs/disenos/diseno_base_combate_forja.md): geometría/fuerza, cadencia real del motor, desgaste/coste límite, carga imbuida, metadatos opacos, enemigos y sesión/arte del Herrero. No son decisiones cerradas que se vuelvan a preguntar. El orden B0–B3 y las condiciones de salida A1–A6 están definidos allí.
