# Venue · registro de desarrollo y pruebas

## 0.1.186 · 15 de diciembre de 2026 · Validada en juego (15/12)

Comentario del usuario sobre la 0.1.185 (prueba en juego): casi perfecto, pero al empezar a acercarse el emblema se actualiza raro. Causas: la elevación subía de 12° a 30° con la cercanía y cada relevo de ancla (cada 13 bloques) nacía con fundido de entrada mientras la anterior se fundía, con dos emblemas y parpadeo. Ahora la elevación es fija a 12°, el relevo nace ya visible (`star_seed`) y la ancla vieja se retira de golpe; el fundido queda solo para mostrar u ocultar de verdad. Las cifras siguen mostrando la distancia. Detalle: [evidencias/0.1.186](evidencias/0.1.186/README.md). Validada por el usuario el 15/12: «ya probé el localizador y funciona correctamente, está hermoso». No empaquetada.

## 0.1.185 · 15 de diciembre de 2026 · Por validar

Instalada en el servidor de pruebas el 15/12 a las 02:49.

Comentario del usuario sobre la 0.1.184 ([Video](evidencias/prueba%20localizacion.mp4)): marcador fijo (bien) pero bajo en el horizonte y de aparición brusca. Se reutiliza la ancla por jugador y el dibujo en dirección al infinito de la estrella de 0.1.181 para los cuatro eventos, sin recorte al borde, con cono de visión (0,829 / 0,8), elevación de 12° a 30° hacia un punto 40 bloques sobre el objetivo, fundido por fotograma en el cliente (`star_on` por sobrescritura privada, retirada tras el fundido), emblema por especie (`star_species` 0 a 7) y relevo de ancla sin parpadeo. Detalle: [evidencias/0.1.185](evidencias/0.1.185/README.md). Pruebas: 1.392/1.392.

## 0.1.184 · 15 de diciembre de 2026 · Por validar

Comentario del usuario sobre la 0.1.183 (video con el coloso a 600 bloques): la guía solo aparece al mirar (bien) pero el punto lejano sigue al jugador. Ancla real a 160 bloques o menos (emblema y cifras escalan con la distancia, máximo 5,2) y ancla intermedia fija por jugador a unos 120 bloques más allá, renovada solo por proximidad (40), rumbo (25°), movimiento del objetivo (16) o quedar detrás; distancia de visión del servidor de 12 chunks. Detalle: [evidencias/0.1.184](evidencias/0.1.184/README.md). Pruebas: 1.393/1.393. Instalada en el servidor de pruebas el 15/12 a las 02:16.

## 0.1.183 · 15 de diciembre de 2026 · Por validar · Instalada en el servidor de pruebas el 15/12 a las 01:42

Decisión del usuario con el jefe (15/12): guía unificada de colosos y eventos con punto guía, distancia en bloques y emblema de cada criatura en lugar de la estrella. Partículas por jugador (emblema `beacon_guide_<especie>` y cifras `beacon_guide_digit` del atlas del equipo), marca sobre el cuerpo hasta 64 bloques y punto de referencia a 56 más lejos, solo en el cono de visión, oculta a 30 y de vuelta a más de 34. Ampliada a Meteorito, Herrero y Grieta (misma guía, emblemas `beacon_guide_meteor/smith/rift` nuevos de Neon generados con `tools/event_emblems.py`); la estrella `fixed_event_N` se retira. Detalle: [evidencias/0.1.183](evidencias/0.1.183/README.md).

Capa de Céfiro en vuelo creativo (error del usuario 15/12, con segunda opinión de Hydrogen): la capa se pliega y queda inactiva al volar, mantener Saltar o durante 12 ticks tras un toque; la ráfaga 0.1.174 pasa a 12 ticks y se cancela con un segundo toque o el inicio del vuelo; apertura automática tras 10 ticks de caída; sin freno vertical en creativo; `/warland:venue_medir_vuelo` registra el detalle tick a tick. Supervivencia y aventura sin cambios. Pruebas: 1.388/1.388.

## 0.1.182 · 14 de diciembre de 2026 · Por validar

Origen: cambio del equipo `e96ff95` (WARLAND 0.8.106) portado a nuestro código. Estrella de eventos como partículas `fixed_event_1..4` (0,6–96 bloques, cono de visión, oclusión), coloso con estrella anclada sobre el cuerpo cada 4 ticks y lluvia radiante de 270 estelas. Decisión: adopta la versión del equipo (WARLAND 0.8.106); retira la guía de búsqueda de colosos por decisión del usuario 14/12. Instalada en el servidor de pruebas el 14/12 a las 17:44. [Guion](evidencias/0.1.182/README.md).

## 0.1.181 · 14 de diciembre de 2026 · Por validar

Origen: cambios del equipo (WARLAND 0.8.104, fork 0.1.173) portados a nuestro código, lote 2. Estrella privada de eventos, lluvia radiante, avisos globales con `§f`, menú «WL > Activar eventos» con iconos, primera ficha del Bestiario, `registerAgenda`, ajustes de caja e iconos de 16 armaduras y pose de sujeción de las Dagas. Incluye la 0.1.179 y la 0.1.180, sin paquete. 1.373 pruebas automáticas correctas. [Guion](evidencias/0.1.181/README.md).

Resultado parcial 14/12 ([prueba general](evidencias/test%20general.mp4)): Pasa [ind] armas y equipo (Dagas, Martillo, Báculo, Tótem, Gancho), invocación de coloso y método de búsqueda, y sin textos superpuestos con la pesca de Experiencias. Faltan capa, End, A3 (reconexión), comandos individuales y lluvia radiante. Sigue Por validar.

Instalada el 14/12 a las 16:29 en modo autónomo autorizado por el usuario. Venue 0.1.181, Sports 1.10.52 y Experiencias 0.10.1 cargados junto a los 16 BP y 17 RP de WARLAND 0.8.104 del equipo; «Server started» sin errores propios (solo los dos errores de estructuras `warland:atlas_manantial` y `warland:atlas_palma` de WARLAND_BiomesParticles_BP, ajenos). Sin conflictos de alias de comandos. Respaldo `venue/integracion_servidor/respaldos/20261214_162921_39`. SHA `af99ebb12a099c3d8fa4629a4429b17583bc656f9735cf10748875d7636d78d0`.

## 0.1.180 · 14 de diciembre de 2026 · Sin paquete (incluida en la 0.1.181)

Origen: cambios del equipo (WARLAND 0.8.104, fork 0.1.173) portados a nuestro código, lote 1. Dagas 9 → 5 y Báculo 9 → 7 de daño; puerta del End para Dagas, Gancho, Impulso Cinético, Capa y dosel del Tótem; comandos renombrados a `warland:venue*`; HUD de equipo callado en El Pasado; guardas (solicitante inválido, limpieza al cambiar de dimensión), caché de jugadores por tick y reposo de 100 ticks del inventario de impacto; categoría de creativo del equipo. Incluye la A3 de la 0.1.179. 1.364 pruebas automáticas correctas; sin paquete. [Guion](evidencias/0.1.180/README.md).

## 0.1.179 · 14 de diciembre de 2026 · Sin paquete (incluida en la 0.1.181)

A3: la barra vanilla se reaplica con el tiempo restante al reconectar y cambiar de dimensión; el rechazo de la puerta nunca inicia la duración completa. 1.351 pruebas automáticas correctas; sin paquete. [Guion](evidencias/0.1.179/README.md).

## 0.1.178 · 14 de diciembre de 2026 · Por validar

Remonte retirado por decisión del usuario; resto de la capa sin cambios. Servidor de pruebas con `default-player-permission-level=member`. [Guion](evidencias/0.1.178/README.md).

Instalada el 14/12 a las 14:34 por orden del usuario. Venue 0.1.178, Sports 1.10.50 y Experiencias 0.8.0 cargados; «Server started» sin errores. Respaldo `venue/integracion_servidor/respaldos/20261214_143407_794513685`. SHA `b6cfca10e800422ffc52db3f481be7c71598752082dbb091ce066985c954da80`.

## 0.1.177 · 14 de diciembre de 2026 · Rechazo de diseño

El usuario decide retirar el remonte: la capa queda como planeador con ráfaga y encantamientos. Se retira en la 0.1.178.

El remonte anula la caída del picado (hasta 1,2) y luego suma el empuje. 1.345 pruebas automáticas correctas. [Guion](evidencias/0.1.177/README.md).

Instalada el 14/12 a las 14:26 por orden del usuario. Venue 0.1.177, Sports 1.10.50 y Experiencias 0.8.0 cargados; «Server started» sin errores. Respaldo `venue/integracion_servidor/respaldos/20261214_142633_52`. SHA `a6e2c583fc3445599382a42e3013fe8231da0d98b516b1de16ab70447d8b5476`.

## 0.1.176 · 14 de diciembre de 2026 · Falla parcial [ind]

Resultado del jugador: planeo sin saltos de pose y temblor en primera persona «muchísimo mejor» (**Pasa [ind]**). Remonte: **Falla [ind]**, cae más rápido en vez de subir; el impulso no anulaba la caída del picado. Corrección en la 0.1.177.

Corrige los fallos de la 0.1.175: frenazo visual solo con freno ≥ 0,3; remonte con energía total del picado (0,3–0,7) y aviso «Remonte». 1.344 pruebas automáticas correctas. [Guion](evidencias/0.1.176/README.md).

Instalada el 14/12 a las 14:14 por orden del usuario. Venue 0.1.176, Sports 1.10.50 y Experiencias 0.7.2 cargados; «Server started» sin errores. Respaldo `venue/integracion_servidor/respaldos/20261214_141438_67`. SHA `b481c3b80fab664fea2517a8203874702606df3d1ca454b4e52749c28b51d7a2`.

## 0.1.175 · 14 de diciembre de 2026 · Falla [ind]

Resultado del jugador ([cefiros.mp4](evidencias/cefiros.mp4)): animaciones con saltos (el freno de mantenimiento mostraba la pose de frenazo cada ~0,5 s) y remonte imperceptible (solo medía velocidad horizontal). Ambas causas se corrigen en la 0.1.176.

Animaciones R5 de la Capa según la propuesta de Neon (prioridades 1 y 2), aprobadas por el usuario tras ver las [poses renderizadas](previews/capa_cefiros/revision_05/hoja_poses_R5.png). Señales nuevas `brake` y `pullup`; picado calculado en el adjunto. 1.342 pruebas automáticas correctas. [Guion](evidencias/0.1.175/README.md).

Instalada el 14/12 a las 13:57 por orden del usuario. Venue 0.1.175, Sports 1.10.50 y Experiencias 0.7.1 cargados; «Server started» sin errores. Respaldo `venue/integracion_servidor/respaldos/20261214_135702_667970403`. SHA `17b155dfb7b38719b2fa3d59a00d31e70d0a54129bbc9a7a40c28d75b3c9131a`.

## 0.1.174 · 14 de diciembre de 2026 · Por validar

Resultado comunicado por el jugador (14/12, [cefiro.mp4](evidencias/cefiro.mp4)): temblor en primera persona casi desaparecido, frenazo natural y ráfaga en creativo con Saltar: **Pasa [ind]**. Picado y remonte: No probado. Ningún hito Hecho.

Resultado de la 0.1.173: sin parpadeo del icono y mejor vuelo en creativo, **Pasa [ind]**; en `normal` cae casi en caída libre (y 106→78 en ~2 s, [cefiro.mp4](evidencias/cefiro.mp4)). La 0.1.174 añade una frenada puntual, sube el umbral de picado a −0,70 y permite la ráfaga en creativo con Saltar (con retraso de 6 ticks para no confundirla con el doble salto). 1.340 pruebas automáticas correctas. [Guion](evidencias/0.1.174/README.md).

Instalada el 14/12 a las 13:40 por orden del usuario. Venue 0.1.174, Sports 1.10.50 y Experiencias 0.7.1 cargados; «Server started» sin errores. Respaldo `venue/integracion_servidor/respaldos/20261214_134049_197396785`. SHA `270f0e45eba7334afe43aa8e4567ebde637cdd1c339a28f15a088636178ccecc`.

## 0.1.173 · 14 de diciembre de 2026 · Por validar

Resultado de la 0.1.172 en cliente: `sin pose` sigue temblando; `sin vertical` mejora pero cae en picado ([cefiro.mp4](evidencias/cefiro.mp4)). Causa: corrección vertical del servidor por tick. La 0.1.173 sostiene el planeo con caída lenta vanilla, deja el impulso solo en horizontal y sustituye el gesto de Agacharse en creativo por apertura automática al dejar de volar. Tras revisión de Hydrogen se añade un remonte puntual tras picado y se refuerza la detección de caída lenta ajena. 1.337 pruebas automáticas correctas. [Guion](evidencias/0.1.173/README.md).

Instalada el 14/12 a las 13:28 por orden del usuario. Venue 0.1.173, Sports 1.10.50 y Experiencias 0.7.0 cargados; «Server started» sin errores. Respaldo `venue/integracion_servidor/respaldos/20261214_132807_324012690`. SHA `08225ef525800ea9adeba16edf7f776091cc370e25f87e12e537d5b8407d0b3f`.

## 0.1.172 · 14 de diciembre de 2026 · Por validar

Lote de estabilidad preparado por Claude con subagentes. `isVenueOperator` exige rol Operator; lecturas ilegibles de boleto de Grieta, botín pendiente, historial y puntero del registro se conservan sin escribir y avisan una vez; modo de diagnóstico de la Capa (`sin pose`, `sin vertical`) para aislar el temblor en primera persona; presentaciones de colosos para quien llega tarde, con una sola pausa por encuentro y tope de 120 ticks. 1.334 pruebas automáticas correctas. Sin BDS aislado ni cliente todavía. [Guion y evidencia](evidencias/0.1.172/README.md).

Instalada el 14/12 a las 12:51 por orden del usuario. Venue 0.1.172, Sports 1.10.50 y Experiencias 0.6.1 cargados; «Server started» sin errores. Respaldo `venue/integracion_servidor/respaldos/20261214_125153_545342439`. SHA `99e3468f131096bf6bc69504d89283b70f8745d957e9a32b01ff5fce189086bc`.

## 0.1.171 · 14 de diciembre de 2026 · Por validar

Entre 4:44 y 4:48 de «Colosos cinematcas.mp4» aparece el Búho de piedra. La 0.1.171 retira la estatua y activa el despegue R2 en la entidad. [BDS aislado](evidencias/0.1.171/bds_buho.log) registró 81 ticks de señal compartida con un observador simulado y sin observadores. 1.322 pruebas automáticas correctas. El servidor cargó Venue a las 01:30:08 de Bogotá con [826 archivos coincidentes](evidencias/0.1.171/entrega_verificada.json) y Sports intacto. [Prueba visual pendiente](evidencias/0.1.171/README.md).

## 0.1.170 · 14 de diciembre de 2026 · Por validar

El vídeo de la 0.1.169 muestra la toma de cámara y gestos incompletos. El usuario informó además que el Gorila seguía caminando. La 0.1.170 separa el gesto de la marcha con un controlador privado por observador. Pausa el avance del coloso y protege el encuadre cuando la vegetación bloquea el recorrido.

El servidor de pruebas cargó Venue a las 01:15:56 de Bogotá. [Paquete y entrega](evidencias/0.1.170/entrega_verificada.json) con 826 archivos idénticos, Sports sin cambios y 1.319 pruebas automáticas aprobadas. [BDS aislado](evidencias/0.1.170/bds_ubicaciones.log) con cinco actores reales y jugadores simulados. El Gorila se mantuvo inmóvil durante 80 ticks y retomó su ruta. [Guion de cliente](evidencias/0.1.170/README.md) pendiente en todos los casos.

## 0.1.169 · 14 de diciembre de 2026 · Por validar

Integrada la [revisión 02](previews/entradas_colosos/revision_02/README.md) con adaptaciones de posición al descubrir al coloso vivo. Curvas de cámara, gestos privados de 80 ticks, sonido y partículas. La cámara de desembarco cuenta como descubrimiento. El despegue del Búho se reserva para el final de la estatua. El emblema deja 0,8 bloques libres junto al haz.

[Guion único y límites de cliente](evidencias/0.1.169/README.md). Pasaron 54 pruebas aisladas de cámaras y sistemas relacionados y 1.307 en la suite completa. Los 201 scripts coincidieron byte a byte tras recompilar. Los diez OGG obtuvieron una correlación de al menos 0,987 con la revisión 02. La [sonda aislada](evidencias/0.1.169/bds_ubicaciones.log) registró la interrupción de la entrada y 80 ticks de despedida en las cinco especies con espectador simulado. Resultado inicial en Bedrock con jugador real · No probado.

[Instalada y cargada](evidencias/0.1.169/despliegue.log) el 14 de diciembre a las 00:59:20 de Bogotá con Sports 1.10.50. [825 archivos coincidentes](evidencias/0.1.169/entrega_verificada.json), 298 BP y 527 RP.

## 0.1.168 · 14 de diciembre de 2026 · Por validar

«Busqueda test.mp4» de la 0.1.167. El haz y el icono se emiten sobre la posición viva del coloso. Eliminada la búsqueda de suelo intermedio. Se apagan a 48 bloques y vuelven por encima de 56. Se conserva la flecha a larga distancia y cuando el destino queda fuera del máximo de renderizado comunicado por el dispositivo.

[Resultados y guion de cliente](evidencias/0.1.168/README.md). Pasaron 1.296 pruebas automáticas y la sonda de las cinco especies en servidor aislado con observadores simulados. Se recompilaron 199 scripts idénticos. Los 508 recursos del RP, excluido el manifiesto, se conservan. Visibilidad y comodidad en cliente pendientes.

Instalada a las 00:25 de Bogotá con Sports 1.10.50. Los 805 archivos de Venue coinciden entre la compilación, el paquete y el servidor. [Diferencias con la 0.1.167](evidencias/0.1.168/alcance_167_168.json).

## 0.1.167 · 14 de diciembre de 2026 · Por validar

«Busqueda test.mp4» y «Cangrejo subida.mp4». Se sustituye el aro cercano a la cámara por una columna con emblema privado al mirarla. Pausa direccional con recuperación de controles. Revisión del inicio de ataques sin rival. El Crustáceo conserva el rumbo al tocar la ribera, busca un paso lateral y emite sonidos breves según el desplazamiento. [Evidencias y guion único](evidencias/0.1.167/README.md).

En BDS 1.26.70.3 aislado pasaron siete grupos de pruebas. La versión anterior quedó en agua en cuatro recorridos. Esta llegó a Y 64 en los cuatro y rodeó la pared sin modificarla. Se observaron cero ataques sin jugador en 900 muestras. Tras las pruebas de servidor se actualizaron únicamente [tres texturas de emblemas](evidencias/0.1.167/comparacion_arte.json). [Comparativa](evidencias/0.1.167/emblemas.png). Vista, audio, control y comportamiento en el mundo de los jugadores pendientes de prueba.

[Pruebas finales](evidencias/0.1.167/pruebas.log) 1.294/1.294, recompilación de 199 scripts idénticos, 346 JSON analizados y 805 archivos coincidentes entre [paquete, compilación e instalación](evidencias/0.1.167/entrega_verificada.json). [Arranque](evidencias/0.1.167/despliegue.log) a las 00:14 de Bogotá junto con Sports 1.10.50.

## 0.1.166 · 13 de diciembre de 2026 · Por validar

Recorridos completos y programados a 256–2.048 bloques del participante más cercano en el Overworld. El ensayo de un minuto permanece local. Los anuncios omiten coordenadas y la guía orienta por jugador. Presentación al descubrir al coloso y cámara breve durante la retirada. Se ajustaron la búsqueda de claros, la lectura bajo copas, las variantes de bioma y la salida inicial. [Evidencia y una pasada en cliente](evidencias/0.1.166/README.md).

1.262 pruebas automáticas superadas. Seis sondas de Bedrock dedicado pasaron, incluida la de aparición de las cinco especies con dos posiciones simuladas. En la primera ejecución local del Búho se había descargado el área del invocador simulado al limpiar Geoda. La sonda mantuvo esa zona durante la invocación y la liberó antes de probar el final por vida. Los resultados en cliente y multijugador real quedan pendientes.

## 0.1.165 · 13 de diciembre de 2026 · Por validar

Duplicado el radio horizontal de las garras del Búho. Se actualizó el caso de esquiva que esperaba evitar el agarre a cuatro bloques. En la secuencia completa ahora hay contacto a 4 y se evita a 4,25. Pasaron 1.240 pruebas. En Bedrock dedicado se comprobó el borde con posición de soporte de armadura y jugador simulado. Quedan pendientes el anillo y la elevación en cliente. [Evidencias y guía del entorno](evidencias/0.1.165/README.md).

## 0.1.164 · 13 de diciembre de 2026 · Por validar

El usuario confirmó que ve la ruptura y la elevación del Búho en el recorrido anterior. Reportó frenesí tardío, agarre estrecho y poca dificultad en pareja. [Diagnóstico, cambios y guion único](evidencias/0.1.164/README.md). Se añadió presión compartida desde fase I, ciclos repetibles, prioridad por contacto visible, resistencia por participantes y agarre ampliado. Se conserva el comportamiento de un solo ciclo al cargar encuentros previos sin contador.

1.239 pruebas automáticas superadas y cinco sondas de servidor dedicado satisfactorias. Sin prueba humana de esta entrega. Quedan por observar el ritmo real en pareja, el cambio de presa antes del aviso y el margen para esquivar el agarre.

## 0.1.163 · 13 de diciembre de 2026 · Por validar

Colosos 2.0 oficial para todos los encuentros nuevos, incluidos los programados. Retirados el selector de frenesí y las modalidades duplicadas de prueba. [Evidencias y una sola pasada](evidencias/0.1.163/README.md). El frenesí duplica el daño, el Búho eleva hasta el objetivo de diez bloques y suelta sin efecto en condiciones normales. Se incorporan desgaste, interacción con el terreno, Geoda excepcional y maestría. Se corrigieron 49 valores de animación del Ciempiés.

La primera suite detectó una expectativa antigua sobre el texto de encuentros completados. Se actualizó para exigir el total y la nota de registros anteriores sin clasificar. Pasaron 1.215 pruebas y cinco sondas de BDS. El recorrido automático del Crustáceo se inició y canceló. No se esperó su vencimiento. [PC] [móvil] [ind] [multi] — No probado en cliente.

## 0.1.162 · 13 de diciembre de 2026 · Por validar

[Test colosos y evidencias](evidencias/0.1.162/README.md). En 0.1.161 el jugador informó pérdida de animaciones y demora. Los registros muestran dos activaciones tardías y seis intentos sin éxito del Ciempiés. En 0.1.162 se separan los gestos de frenesí de las bibliotecas anteriores y se simplifica el controlador. Tres golpes en cuatro segundos, con el decisivo en fase II. El rojo termina al salir del frenesí independientemente del resultado. Sin cambios de daño ni de la duración del aviso.

Pasaron 1.182 pruebas automáticas. Se compararon 52 clips originales, 50 estados y 464 transiciones con la 0.1.160. La recompilación independiente reprodujo los 189 scripts. Reproducción en cliente [PC] [móvil] — No probado.

## 0.1.161 · 13 de diciembre de 2026 · Por validar

[Frenesí y ruptura](docs/disenos/colosos_frenesi_y_ruptura.md) · [Estudio ocular](previews/colosos_errantes/combate_06/ojos.jpg) · [Evidencias](evidencias/0.1.161/README.md) · [Prueba única](docs/pruebas/colosos_0_1_161.md).

Las cinco especies usan el frenesí una vez en el ensayo 2.0 con el ajuste activo por defecto. Los ojos rojos persisten al mantener la guardia y se apagan al romperse. La curación queda reservada antes de modificar vida. La ruptura abre tres segundos para el grupo. La variante 2.3 sigue disponible entre ensayos.

Pasaron 1.176 pruebas, sin omisiones, y cinco sondas aisladas en BDS 1.26.70.3. La primera ejecución conjunta agotó memoria. Se corrigió la comparación de los dos atlas que reubican el iris y se repitieron las pruebas con cargas separadas. En tres arranques, Geoda conservó la señal de guardia, la ruptura y el recuento de 12 fragmentos previstos. Cliente [PC] [móvil] [ind] [multi] — No probado.

## 0.1.160 · 13 de diciembre de 2026 · Por validar

[Colosos 2.3](docs/disenos/colosos_2_3.md) · [Estudio](previews/colosos_errantes/combate_05/README.md) · [Evidencias](evidencias/0.1.160/README.md) · [Una pasada en cliente](docs/pruebas/colosos_0_1_160.md).

La prueba corta 2.0 incorpora lectura de conducta, cinco secuencias, ajuste de armadura, efectos locales, cámara y música. Se corrigieron la prioridad del Búho frente a un arquero, la oportunidad de andanada, el recuento de sus impactos y las acciones pendientes al cierre del ensayo. Se conserva el recorrido clásico.

La primera ejecución de reinicio esperaba que siguieran pendientes todos los pagos. El servidor ya había reanudado el primero. La prueba definitiva guardó 3/5, reanudó hasta 5/5 y contó 12/12 fragmentos. Pasaron las cinco sondas en BDS 1.26.70.3, incluidas 114 muestras de daño, 4.752 rayos y seis flechas. Suite final de 1.128 pruebas sin fallos ni omisiones, con 17 minutos equivalentes de simulación. Escudo simulado y armadura aplicada por Bedrock.

Servidor compartido iniciado a las 20:29:29 de Bogotá con Venue 0.1.160 y Sports 1.10.50. Coinciden 711 archivos y 319 JSON. Sin dependencias beta. [Paquete](paquetes/warland_venue_0.1.160.mcaddon) · [SHA-256](paquetes/warland_venue_0.1.160.mcaddon.sha256). Sin cambios en Sports. Cliente [PC] [móvil] y partida [multi] — No probado.

**0.1.159 · Por validar.** [Colosos y prueba](docs/feedback/colosos_0_1_159.md). Test colosos de 0.1.158 revisado con Neon. En 0.1.159 pasan 1074 pruebas y tres sondas aisladas. Cliente pendiente.

**0.1.158 · Por validar.** [Colosos 2.2](docs/disenos/colosos_2_2.md) · [Prueba única](docs/pruebas/colosos_0_1_158.md). El usuario informó que no podía golpear cabeza y grupa de Geoda ni extremos del Ciempiés. Se reprodujo en BDS el fallo de pivotes y la lectura de vida proyectada. 1067 pruebas automáticas sin fallos. [Evidencias y despliegue](evidencias/0.1.158/README.md). Cliente PC, móvil y multijugador sin comprobar. Sin cambios de versión en Sports.

**0.1.157 · Por validar.** [Ensayo 2.0 de un minuto](docs/pruebas/colosos_0_1_157.md). Música individual en la zona de 100 bloques, cambio de tema en fase II, flanqueo y memoria de ataques de las cinco especies. Daño sin cambios. 0.1.156 quedó en laboratorio. 1047 pruebas automáticas sin fallos y sonda estable de Geoda completada. Pendientes audio en cliente y dificultad con Protección IV. [Evidencias](evidencias/0.1.157/README.md).

**0.1.155.** Por validar. 1.038 pruebas, sonda BDS aislada y 694 archivos cotejados en el servidor. [Evidencias](evidencias/0.1.155/README.md) · [Guion](docs/pruebas/colosos_0_1_155.md).

**0.1.154.** Por validar. Revisado Test colosos actualizado. Eliminado el daño autónomo y ajustadas cinco especies. Compilación, 1.029 pruebas, sonda estable y cotejo de 665 archivos correctos. [Evidencias](evidencias/0.1.154/README.md) · [Guion](docs/pruebas/colosos_0_1_154.md).

**0.1.153.** Por validar. Revisados Test colosos y Bestiario. La sonda repitió Geoda después de retirar 94 bloques. Pasaron 1.018 pruebas y 14 del instalador. Se cotejaron los 651 archivos con el servidor compartido. [Evidencias](evidencias/0.1.153/README.md). [Prueba](docs/pruebas/fase_ii_0_1_153.md).

**0.1.152 · Por validar.** El usuario acepta los trofeos R3 tras revisar Geoda y Ciempiés. Se conservan los tres restantes de R2. Se corrigieron el doble par de ojos de Geoda, la ventana tras cancelar un salto, el crédito al reconectar y las reservas de entrega. Pasaron 1.012 pruebas de Venue y 14 del instalador. En la sonda aislada las cinco especies alcanzaron fase 2 con 250/500 de vida. El servidor de pruebas cargó 0.1.152 y se cotejaron 647 archivos. Pendientes PC, móvil y grupo. [Evidencias](evidencias/0.1.152/README.md) · [Guion de prueba](docs/pruebas/colosos_2_0_0_1_152.md).

**0.1.151 · Por validar.** Revisado Test colosos de 3 min 50 s. Corregidos el contacto de la roca, los rayos cortos y el apuntado de Salmuera. La sonda aislada midió 2,08–2,95 corazones con Protección IV y mantuvo los límites sin equipo. Pasaron 964 pruebas de Venue y 14 del instalador. El servidor de pruebas cargó la versión y se cotejaron 585 archivos. [Evidencias](evidencias/0.1.151/README.md). Pendiente la prueba en cliente. [Cambios y prueba](docs/pruebas/combate_0_1_151.md).

**0.1.150 · Por validar.** Revisado Test colosos actualizado. Se corrigieron la respuesta del Gorila en orillas y la Salmuera inclinada. Se integraron cámaras, controles, barra, efectos, libros, comercio y optimización de pistas constantes. Pasaron 956 pruebas de Venue, 14 de integración y la sonda aislada en Bedrock 1.26.70.3. El servidor compartido cargó la entrega y se cotejaron los 585 archivos. [Evidencias](evidencias/0.1.150/README.md). Pruebas gráficas y táctiles pendientes. [Cambios y prueba](docs/pruebas/experiencia_0_1_150.md).

**0.1.149.** Hydrogen detectó posiciones desde las que los colosos no respondían. En la comparación, el Gorila de 0.1.149 se acercó desde 13 hasta 2,44 bloques y lanzó la Carga. Desde la terraza visible anunció el Salto. La pared y el arquero sin impactos quedaron sin contacto. Pasaron 935 pruebas de Venue, 14 de integración y la sonda de Bedrock estable. Se cotejaron los 573 archivos instalados en el servidor de pruebas. Combate y visibilidad del tótem pendientes en cliente. [Guion](docs/pruebas/respuesta_por_alcance_0_1_149.md) · [Evidencia](evidencias/0.1.149/README.md).

**0.1.148.** El tótem usa el icono propio de Bedrock en ambas manos. Los colosos recuperan apoyo y responden al combate en desniveles. Pasaron 929 pruebas de Venue, 14 de integración y la sonda estable en ambas ranuras del tótem. La simulación del Gorila confirmó un ataque al bordear el escalón y al responder a un agresor visible desde el mismo apoyo. La pared y la esquiva evitaron el contacto. Se cotejaron los 573 archivos instalados. Agarre y combate con jugadores por validar en PC y móvil. [Guion](docs/pruebas/totem_y_terreno_0_1_148.md) · [Evidencia](evidencias/0.1.148/README.md).

**0.1.147.** Los colosos anticipan trayectorias consistentes antes de avisar el ataque y comprueban cruces entre muestras durante el contacto. En el ensayo de Salmuera con el adaptador real, el cruce lateral constante pasó de 0 a 12 PV de daño al tick 38. Invertir en el tick 16 siguió evitando el chorro. Pasaron 922 pruebas de Venue, 14 de integración y la sonda estable. En el servidor de pruebas se cotejaron los 576 archivos instalados. Combate con jugadores por validar en PC y móvil. [Guion](docs/pruebas/blancos_en_movimiento_0_1_147.md) · [Evidencia](evidencias/0.1.147/README.md).

**0.1.146.** Tótem con poses por mano y perspectiva, respuestas de colosos a la insistencia y registro conservador del bambú. Pasaron 915 pruebas de Venue, 14 de integración y una sonda estable de colosos y despeje/restauración de bambú. Se cotejaron los 576 archivos en el servidor de pruebas y el puerto 19132 volvió a escuchar. Agarre y combate con jugadores quedan por validar en PC y móvil. [Guion](docs/pruebas/agarre_y_combate_0_1_146.md) · [Evidencia](evidencias/0.1.146/README.md).

**0.1.145.** Pasaron 905 pruebas y una sonda estable aislada de los cinco colosos, rayos y daño nativo. Se cotejaron los 575 archivos de la instalación en el servidor de pruebas. En la grabación posterior se observaron el agarre del tótem, combates cuerpo a cuerpo y el conflicto del bambú seguido de retirada completa. [Evidencia](evidencias/0.1.145/README.md) · [Observaciones del vídeo](docs/pruebas/agarre_y_combate_0_1_146.md#observaciones-de-la-grabación).

**0.1.144.** Gorila y tótem compilados y publicados. Servidor compartido cargó 0.1.144 y abrió el puerto 19132. Se cotejaron los 573 archivos compilados y recursos con el manifiesto. Pasaron 890 pruebas automáticas. El BDS estable aislado comprobó aparición, marcha, pago único, limpieza y daños 14/16/18 HP sobre un gólem. Recompensa al 20 % elegida para este lote. Jugadores aliados confirmados por el usuario. Prueba en cliente pendiente. [Guion y límites](docs/pruebas/gorila_totem_0_1_144.md).

**Tótem del Rugido Primordial · estudio R1.** Modelo y tres clips en Blockbench para la recompensa del gorila. Preview con sonido y partículas por revisar. Prueba en cliente pendiente. [Ver el estudio](previews/totem_rugido_primordial/revision_01/README.md).

**Gorila · estudio R2.** Lianas pintadas en el pelaje del hombro, brazo, pecho y lomo. Revisión visual pendiente. [Comparación y vídeo](previews/gorila/revision_02/README.md).

**Gorila · estudio R1.** Reposo, marcha y tres ataques renderizados. Daño estimado a partir de los colosos existentes. Prueba en cliente: No probado. [Vídeo y balance](previews/gorila/revision_01/README.md).

**0.1.143.** El jugador aprueba el bestiario y la simplificación de menús anteriores. Se separó el bestiario en un objeto fabricable. Pasaron 879 pruebas automáticas y se cotejaron los 552 archivos de la versión cargada en el servidor de pruebas. Pendiente la prueba del nuevo libro en cliente. [Libros de Venue](docs/pruebas/libro_bestiario_0_1_143.md).

**0.1.142.** Pasaron 877 pruebas automáticas. Se comprobaron notas individuales, obstáculos, ángulo de mirada, encuadre costero y aviso único. Prueba en cliente pendiente. [Notas del bestiario](docs/pruebas/notas_del_bestiario_0_1_142.md).

**0.1.141.** Pasaron 876 pruebas automáticas. Se comprobó la navegación del miembro y la correspondencia de las cuatro fichas con los materiales del encuentro. Lectura en Bedrock por validar. [Bestiario y menús](docs/pruebas/bestiario_y_menus_0_1_141.md).

**0.1.140.** El jugador sigue percibiendo temblor tras la 0.1.139. Se retiró la transformación global del modelo y se comprobó la máscara de perspectiva. Pasaron 875 pruebas automáticas. Resultado comunicado por el jugador en la 0.1.140: **Falla**. Persiste el temblor en primera persona. Seguimiento aplazado a petición suya. [Prueba de la vista](docs/pruebas/vista_cefiros_0_1_140.md).

**0.1.139.** Se revisó el cruce del lago en «buho.mp4» (8,63 s). En BDS aislado, la variación RMS de aceleración descendió un 36,5 % en el ensayo comparativo. Pasaron 875 pruebas automáticas. Pendiente comprobar la sensación en cliente. [Ensayo de movimiento](docs/pruebas/movimiento_cefiros_0_1_139.md).

**0.1.138.** En «buho.mp4» se aprecia centelleo durante el cruce hacia la cascada. Se ajustó el atlas al del cliente 1.26.70.3. Comparación en cliente pendiente. [Revisión del vídeo](docs/pruebas/parpadeo_terreno_0_1_138.md).

**0.1.137.** Se reprodujo la caída sin protección al anclar el suelo. La corrección distingue bloque, ranura, tipo de daño y lanzamiento. Pasaron 874 pruebas automáticas. El temblor y el aterrizaje real quedan por validar. [Prueba de movilidad](docs/pruebas/movilidad_0_1_137.md).

**0.1.136.** Se reprodujo en prueba automática la llegada de la primera pulsación después de perder suelo. La capa espera una nueva pulsación. Las 871 pruebas pasaron. Por validar en cliente. [Prueba de salto y postura](docs/pruebas/salto_y_postura_0_1_136.md).

**0.1.135.** El jugador aprecia mejor planeo en la 0.1.134. La nueva revisión abre el ala en la batida y pliega las plumas al recogerla. Pasaron 871 pruebas automáticas. Aspecto en cliente por validar. [Vídeo y prueba](docs/pruebas/alas_del_buho_0_1_135.md).

**0.1.134.** En «buho.mp4», de 0:34 a 0:40, se pasa de Y=106 a Y=226. Se redujo la velocidad y se acotó la altura recuperable. Pasaron 871 pruebas automáticas. Pendiente de prueba con jugador. [Prueba de vuelo](docs/pruebas/vuelo_del_buho_0_1_134.md).

**0.1.133.** Restauración de las alas de la 0.1.131. Pasaron 870 pruebas automáticas y la recuperación de una pieza marcada en BDS aislado. Planeo nuevo en cliente pendiente. [Prueba del planeo](docs/pruebas/capa_planeo_0_1_133.md).

**0.1.132.** El jugador confirma ambos libros en la versión anterior. En «buho.mp4» se ven la capa equipada y las pruebas de los libros. Este lote pasa el planeo al motor de Bedrock. Pendiente prueba en cliente. [Prueba del vuelo](docs/pruebas/alas_nativas_0_1_132.md).

**0.1.131.** La capa responde a pulsaciones sucesivas en el aire para abrir, remontar y plegar. Por validar con jugador. [Prueba de vuelo](docs/pruebas/planeo_por_toques_0_1_131.md).

**0.1.130.** El jugador detectó que el filtro de la 0.1.129 deshabilitaba las alas en creativo. Corregido en el script, pendiente la prueba visual. [Guion de vuelo](docs/pruebas/vuelo_creativo_0_1_129.md#01130--alas-en-creativo).

**0.1.129.** En la 0.1.128 se ve una ráfaga en creativo y tirones después de retirar la capa. Se corrigió la activación en creativo. Sigue pendiente identificar si hay un segundo origen en el tramo con el pecho vacío. [Prueba del ascenso](docs/pruebas/vuelo_creativo_0_1_129.md).

**0.1.128.** Se localizó en la sesión grabada una consulta a flechas ya eliminadas. Se conserva el tirador antes de que desaparezca la flecha. Comprobación con jugador pendiente. [Prueba del lote](docs/pruebas/capa_y_combate_del_buho_0_1_127.md#01128--respuesta-al-arco).

**0.1.127 · Búho.** En la grabación de la 0.1.126 las alas se abren mientras el jugador permanece erguido. La 0.1.127 cambia la pose y su sincronización e incorpora los libros y el nuevo daño. Prueba con jugador de esta versión pendiente. [Guion del lote](docs/pruebas/capa_y_combate_del_buho_0_1_127.md).

**0.1.126 · Búho Áureo y Capa de los Céfiros.** Prueba aislada de invocación, vida, plumas, Vórtice, retirada y coexistencia de los dos encantamientos vanilla. Resultado con jugador para este lote: No probado. [Guion y evidencia](docs/pruebas/buho_y_capa_0_1_126.md).

**Capa de los Céfiros · R2 de estudio.** Se reprodujo el cruce con la cabeza en la R1. La R2 separa los pivotes y baja la sujeción. La prueba de intersección del maniquí pasó en las 13 orientaciones muestreadas. En cliente: No probado. [Detalle y vídeo](previews/capa_cefiros/revision_02/README.md).

**Capa de los Céfiros · Estudio R1.** Cinco clips en el modelo de Blockbench. Se comprobaron los empalmes de las poses y se renderizó un recorrido con planeo, ráfaga y aterrizaje. Resultado en cliente: No probado. [Película y vistas](previews/capa_cefiros/revision_01/README.md).

**Búho Áureo del Páramo · R3 de estudio.** Ceja y pico ajustados, siete huesos por ala. La comprobación de Blockbench a 30 muestras por segundo cubrió los siete clips. Resultado en cliente: No probado. [Película y detalle del despegue](previews/buho_aureo/revision_03/README.md).

**Búho Áureo del Páramo · R2 de estudio.** Se rehízo el solape de las alas, se redujo el volumen del pecho y se ajustaron los tres ataques con referencias de búhos reales. Pendiente de aprobación visual. [Antes y después, vídeo y fuentes](previews/buho_aureo/revision_02/README.md).

**Búho Áureo del Páramo · R1 de estudio.** Siete clips en Blockbench, incluidos Vórtice de Repulsión, Picado Sónico y Andanada de Plumas Gélidas. Se revisaron la pisada en carga, el encuadre del ascenso y el origen de la andanada. Resultado en cliente: No probado. [Material para revisión](previews/buho_aureo/revision_01/README.md).

**0.1.124 [ind] · Pasa según el jugador.** Probó el gancho con y sin encantamientos y confirmó la aplicación de libros. Comunicó un fallo visual: la pinza apunta al jugador. **0.1.125 [ind] · Pasa según el jugador.** Tras probar la corrección de la pinza en primera persona, comunica «ya esta bien». Dispositivo sin indicar. [Prueba de orientación](docs/pruebas/gancho_libros_0_1_124.md#orientaci%C3%B3n-de-la-pinza--01125).

**0.1.124 · Gancho · Por validar [ind] [PC] [móvil].** En el vídeo actualizado se observa la llegada a las hojas. El lote amplía el alcance y añade coronación y encantamientos. La prueba en servidor estable detectó que el rayo descendente podía devolver el borde de un bloque entero con coordenada local Y=0. Se corrigieron las caras positivas y se probaron los libros combinados y la recuperación del cobro. Pasaron 860 pruebas automáticas. [Gancho y libros](docs/pruebas/gancho_libros_0_1_124.md).

**0.1.123 · Gancho y muda · Por validar [ind].** El jugador comunica que el movimiento mejoró y el daño le parece adecuado. El chorro queda pendiente. En BDS el rayo anterior falló en tres disparos verticales a lana a distancias fraccionarias. La nueva comprobación mantuvo los tres anclajes. En la visita corta la pinza se reservó a 250/500 y se conservó la entrega única. Pasaron 852 pruebas automáticas. [Guion y registro](docs/pruebas/gancho_y_muda_0_1_123.md).

**0.1.122 · Costa · Por validar [ind] [PC] [móvil].** En «crustaceo.mp4» de la 0.1.121 se aprecia un flanco incompleto, la punta desplazada de la andesita, el caparazón horizontal en el escalón y la segunda cámara fija hasta el final del vídeo. Se corrigieron la exportación lateral, la orientación y contacto del garfio, el apoyo de ocho patas y la devolución de vista. Pasaron 850 pruebas automáticas. [Evidencia y repetición breve](docs/pruebas/crustaceo_orilla_0_1_122.md).

**0.1.121 · Crustáceo costero y Gancho de muda · Por validar [ind] [multi] [PC] [móvil].** El jugador aprobó los modelos R3/R4 y eligió cámara automática cercana para el desembarco. Pasaron 842 pruebas automáticas. El aspecto de la toma, el contacto de la pinza con la roca y el manejo del gancho quedan pendientes en cliente. [Guion y evidencia en BDS](docs/pruebas/crustaceo_y_gancho_0_1_121.md).

**0.1.120 · Informe del jugador [ind].** Pasa la vista de dos parcelas en el vídeo actualizado; se ven las coordenadas de centro y salida. El jugador comunica «ahora si funciona mejor». Entrada, regreso y retirada sin probar en esta grabación. [Tiempos y resultados](docs/pruebas/grieta_terreno_0_1_120.md).

**0.1.120 · Por validar [ind].** Rechazo de lana gris en 0.1.119 observado dos veces. La nueva inspección encontró parcela desde las tres posiciones de la grabación en una copia del mundo y recuperó la lana tras reiniciar. Pasaron las 825 pruebas automáticas. Pendiente repetir en cliente. [Detalle y evidencia](docs/pruebas/grieta_terreno_0_1_120.md).

**0.1.119 · Por validar [ind].** En la 0.1.118 se observan rechazos por césped, pizarra, hierro y ladrillos de pizarra en el vídeo del operador. En esta entrega pasaron 823 pruebas automáticas. Pendiente repetir el recorrido en cliente. [Detalle y prueba breve](docs/pruebas/terreno_de_parcelas_0_1_119.md).

**0.1.118 · Por validar [ind].** Implementada la vista de parcela para ambos eventos. Pasaron 821 pruebas automáticas. Pendientes la legibilidad de las marcas y el recorrido en el cliente. [Uso y prueba](docs/pruebas/vista_de_parcela_0_1_118.md).

**0.1.117 · Informe del jugador [ind].** Tras la entrega de Grietas programables, el jugador comunicó «ya funcionan los dos». No detalló los dos casos, el dispositivo ni los avisos. Los resultados individuales del guion quedan sin desglosar.

**0.1.117 · Por validar [ind].** Se conserva el calendario anterior al incorporar las grietas. Pasaron 818 pruebas automáticas. **Agenda 0.1.116 [ind] · Pasa** para el aspecto del libro en mano y la interfaz, según el usuario. Dispositivo y perspectivas sin detallar. [Uso y prueba](docs/pruebas/grietas_programadas_0_1_117.md).

**0.1.116 · Por validar [ind].** En el vídeo de la 0.1.115 se observan el marco rectangular de foco y la navegación entre eventos. En esta revisión se retiró el marco, se añadió un pliegue direccional y se modeló el libro en mano. Pasaron 815 pruebas automáticas. El aspecto en cliente queda pendiente. [Captura, modelo, animación y prueba](docs/pruebas/agenda_0_1_116.md).

**0.1.115 · Por validar [ind] [PC] [móvil].** El BDS estable cargó la agenda y creó las cuatro páginas. Pasaron 814 pruebas automáticas. Pendientes la lectura en pantalla, la receta y la convivencia visual con otros menús. [Guion y vista de estudio](docs/pruebas/agenda_0_1_115.md).

**0.1.114 · Por validar [ind].** En BDS estable se comprobó la colocación del puesto en otro claro, la protección de cofres, la apertura al oeste y la restauración tras reiniciar. Pasaron 811 pruebas automáticas. La confirmación de un libro sin XP consultó dos ranuras. Pendiente la pasada del jugador en terreno habitual. [Evidencia y guion](docs/pruebas/colocacion_y_rendimiento_0_1_114.md).

**0.1.113 · Mejora directa [ind] · Pasa.** El jugador confirmó en cliente la subida de I a II con otro libro I del mismo encantamiento. Reproducido en 0.1.112 el rechazo de Sifón I sobre un arma con Sifón I. Comprobada en BDS estable la mejora con el libro I coincidente en las tres familias, el límite II y el cobro único. Pasaron 801 pruebas automáticas. El usuario descartó el brillo adicional. [Uso y prueba breve](docs/pruebas/mejora_encantamiento_0_1_113.md).

**0.1.112 · Armaduras propias [ind] · Pasa.** El jugador confirmó el uso de los libros personalizados sobre armadura con nombre distinto, desgaste y otros encantamientos. No especificó dispositivo, conjunto ni niveles. Solicitó el brillo vanilla cuando la pieza lleva un encantamiento de Warland. [Prueba y alcance](docs/pruebas/libros_equipo_propio_0_1_112.md).

**0.1.112 · Por validar [ind].** Cada opción y el aviso de cobro identifican la pieza elegida. Pasaron 801 pruebas automáticas. En BDS estable se comprobaron las claves de los ocho petos y botas compatibles. Pendiente lectura de las opciones en cliente. [Uso y prueba breve](docs/pruebas/libros_equipo_propio_0_1_112.md).

**0.1.111 · Equipo propio, por validar en cliente.** Habilitados los libros del altar y de muestra en la mochila de los jugadores. Retirada la creación de cofres de ensayo. Pasaron 800 pruebas automáticas. **0.1.110 · Yunque [ind] · Pasa:** el jugador confirmó renombrado y combinación con otros encantamientos en las muestras. No indicó dispositivo. [Evidencia técnica 0.1.111](evidencias/0.1.111/libros_bds.log).

**0.1.110 · Por validar [ind] [multi] [PC] [móvil].** Libros de muestra por gesto explícito, costes 5/6/10 y cofres físicos de ensayo por dueño. La sonda estable conservó los datos del objeto y cobró una sola vez tras un corte inyectado. Pasaron 799 pruebas de Node. Pendientes la conservación en yunque y la exclusividad en clientes reales. [Guion único y evidencia](docs/pruebas/libros_y_cofres_estables_0_1_110.md).

**0.1.109 · Reparación con núcleo [ind] · Pasa.** El jugador confirma que pudo reparar su equipo en el yunque vanilla y aprueba la mecánica. [Detalle y prueba](docs/feedback/grieta_0_1_109.md).

**0.1.108 · Por validar [ind] [multi].** El piloto del cofre beta quedó suspendido. En BDS estable, una espada con Filo IV conservó nombre, descripción y desgaste al aplicar Sifón. Se comprobaron fusión, reparación, experiencia insuficiente, siete interrupciones y compatibilidad con libros de la entrega anterior. 796 pruebas automáticas superadas. Pendientes los gestos en cliente y la impresión de combate. [Guion y resultados](docs/feedback/grieta_0_1_108.md).

**Copia Beta · Por validar [ind] [multi].** Sports y Venue arrancaron en una copia del respaldo de las 22:46. Dos jugadores simulados abrieron instancias nativas del mismo bloque en BDS. La conservación de pilas separadas superó un reinicio. Pendiente el uso en dispositivo. [Acceso y prueba](addon/estudios/grietas/cofre_nativo/README.md).

**0.1.107 · Revisión del jugador [ind].** El jugador aprueba la duración del combate con el Heraldo. Pide sustituir la lista de botín por la cuadrícula de cofre de Bedrock con contenido privado. En BDS 1.26.70.3 la sonda creó dos inventarios de 27 ranuras en memoria y comprobó su independencia con Beta APIs. La interacción en cliente sigue por probar. [Resultados de la sonda](addon/estudios/grietas/cofre_nativo/sonda_bds.log).

**0.1.107 · Por validar [ind] [multi].** El jugador confirma las animaciones de las oleadas. En «Grieta test», a los 2:20, la entrega anterior pide espacio sin identificar las recompensas. El ensayo de Bedrock comprobó la consulta con mochila llena, la retirada por pila, la independencia entre defensores y la resistencia del Heraldo. [Detalle y prueba](docs/feedback/grieta_0_1_107.md).

**0.1.106 · Por validar [ind] [multi].** Dos cofres de exploración con tiradas personales. En BDS se comprobó el cobro en ambas ubicaciones, el rechazo de repetición y la conservación de tiradas distintas con inventario lleno. Pasaron 787 pruebas automáticas. [Tabla y prueba](docs/feedback/grieta_0_1_106.md).

**0.1.105 · Por validar [ind] [multi].** En BDS, dos defensores con 25 PV propios recibieron botines privados; un tercero con 24 PV propios y 25 a un enemigo ajeno quedó sin premio. Se conservaron la tirada tras liberar espacio y los objetos en dos interrupciones de escritura. El cofre apareció al ganar y comenzó una ventana de 30 s. [Guion y mediciones](docs/feedback/grieta_0_1_105.md).

**0.1.104 · Por validar [ind].** En «Grieta test» el portón ya aparecía abierto al entrar la cámara. En BDS el nuevo portón siguió entero durante el contacto y se abrió en el tick 38. Los tres golpes quitaron 6 corazones con netherita completa y 3,56 con Protección IV en las cuatro piezas. Pasaron las 783 pruebas automáticas. La lectura visual de los gestos sigue pendiente en cliente. [Guion y evidencia](docs/feedback/grieta_0_1_104.md).

**0.1.103 · Por validar.** Marcha R8 aprobada por el jugador. 775 pruebas automáticas superadas. BDS aislado registró ataques de 12/9/11 PV sin armadura en Normal y Pacífico, esquivas, cambio de flanco, victoria por muerte y por tiempo, restitución de cámara y restauración tras reinicio. Las seis apariencias esperan revisión en cliente. [Guion y evidencia](docs/feedback/grieta_0_1_103.md).

**Heraldo R8 · Marcha por revisar.** En R7 la mano de la espada avanzaba junto a la bota del mismo lado. Al invertir la fase y doblar el codo al regreso, el recorrido longitudinal de la mano pasó de 3,1 a 8,6 unidades de modelo y el de la punta, de 8,3 a 13,1. Medición sobre el centro del guante y del último segmento del filo durante un ciclo de 1,2 s. Las 73 poses muestreadas a 60 Hz cierran en el mismo reposo y el comprobador de cruces no registró penetraciones mayores de 0,5 unidades en las nueve familias vigiladas. Comprobación en Minecraft pendiente. [Comparación de marcha a velocidad normal](previews/heraldo_del_eclipse/revision_08/marcha_comparada.mp4).

**Heraldo R7 · Preview por revisar.** En R6 los guantes conservaban su orientación respecto al torso mientras el mango giraba dentro del puño. En R7 la espada mantiene una posición y una rotación locales constantes respecto al guante derecho en los seis clips. Se ajustaron el balanceo de marcha y el remate de los cortes. El muestreo de 930 poses a 60 Hz registró cero cruces por encima de 0,5 unidades en las nueve familias de piezas examinadas. Cliente Bedrock pendiente. [Comparativa a media velocidad](previews/heraldo_del_eclipse/revision_07/comparacion_agarre.mp4) · [Duelo completo](previews/heraldo_del_eclipse/revision_07/duelo_del_heraldo.mp4).

**Heraldo R6 · Preview por revisar.** Corregidos los saltos de pose del vídeo, las caras coincidentes y el encorvamiento de los brazos en guardia y marcha. Se revisaron seis animaciones a 60 Hz. Prueba en cliente pendiente. [Vídeo, guardia y mediciones](previews/heraldo_del_eclipse/revision_06/README.md).

**Heraldo R5 · Preview por revisar.** «Grieta test» muestra al Heraldo superpuesto al cristal. El estudio propone cámara de entrada, marcha con apoyo, cambio de flanco, tajo, barrido lateral y estocada. [Vídeo y evidencia](previews/heraldo_del_eclipse/revision_05/README.md).

**0.1.102 · Por validar.** El jugador acepta la dificultad de los Rompedores. «Grieta test» registra 12/500 PV en el último segundo de la tercera. En BDS aislado, 340→500 PV al pasar al Heraldo y golpe de 20 al núcleo. Dos vías de victoria comprobadas. Pasaron 765 pruebas automáticas. [Guion y evidencia](docs/feedback/grieta_0_1_102.md).

**0.1.101 · Por validar.** El BDS aislado registró 210 → 240 PV al superar la segunda oleada con el cupo previo agotado. Después, cuatro defensores simulados recuperaron los 100 PV manuales. Pasaron las 760 pruebas automáticas. [Registro BDS](evidencias/0.1.101/curacion_bds.log).

**0.1.100 · Por validar.** Cupo de reparación de 100 PV por oleada y canalización independiente por jugador. En BDS aislado, cuatro jugadores simulados recuperaron 80 y después 20. Suite automática de 759 pruebas. [Detalle y prueba](docs/feedback/grieta_0_1_100.md).

**0.1.99 · Por validar.** En BDS aislado se observaron 15 PV por golpe de devastador y 11 por golpe de bruto al núcleo, y un pulso de reparación de 240 a 260 PV. Aprobación visual de los seis diseños de las oleadas (Acechador y Rompedores R1; tiradores e Invocador R2). [Detalle y prueba](docs/feedback/grieta_0_1_99.md).

**0.1.98 · Por validar.** En «grieta test» se ven 54/500 al llegar los Rompedores y 2/500 a 3:14. En BDS aislado, un jugador simulado canalizó la reparación y el núcleo pasó de 240 a 252 tras una interrupción. Suite automática de 758 pruebas. [Detalle y prueba](docs/feedback/grieta_0_1_98.md).

**0.1.97 · Por validar.** El jugador acepta la segunda oleada de la 0.1.96. Se ven el anuncio a 2:29 y el retorno a 3:59. En este lote las 756 pruebas automáticas pasaron. En BDS aislado ambos Rompedores alcanzaron el núcleo y dos jugadores simulados comprobaron el escalado interior. [Criaturas, ritmo y guion de prueba](docs/feedback/grieta_0_1_97.md).

**Heraldo del Eclipse · Revisión visual.** El usuario aprobó la textura de la pechera en la preview R4. La prueba en Bedrock queda pendiente de integración. [Comparación de pecheras](previews/heraldo_del_eclipse/revision_04/comparacion_pechera.jpg).

**0.1.96 · Por validar.** En BDS el núcleo pasó a la segunda con 476 HP, recibió una flecha desde altura y un jugador simulado recibió Oscuridad I. El vídeo anterior sitúa la pared lisa alrededor de 3:01. [Guion del lote](docs/feedback/grieta_0_1_96.md).

**0.1.95 · Por validar.** El cuarto del cofre oeste se convierte en un almacén pequeño. Las dos muestras del portal son Vorbis mono de 3,60 y 1,25 s. Mezcla y recorrido pendientes de prueba del jugador. [Detalle y prueba](docs/feedback/grieta_0_1_95.md).

**0.1.94 · Revisión de vídeo [ind] [PC].** Se ven los dos cofres, la entrada, los niveles del altar y el retorno por derrota. La apertura exige varios intentos y la arista exterior queda elevada junto a un desnivel. [Minutaje y resultados](docs/feedback/grieta_0_1_94.md#revisión-de-la-grabación-del-jugador).

**0.1.94 · Por validar.** El jugador informó de mejor orientación y sensación en 0.1.93. Esta revisión cambia los accesos a los dos cofres, el remate del altar y la presentación del portal. [Guion y evidencia](docs/feedback/grieta_0_1_94.md).

**0.1.93 · Por validar.** BDS registró los dos recorridos de salto, daño al cristal de ambos tipos de atacante y restauración de la parcela. Lectura del interior y fluidez en cliente pendientes. [Recorrido y prueba](docs/feedback/grieta_0_1_93.md).

**0.1.92 · Por validar.** En BDS aislado se registró un Ciempiés Astral programado con recorrido de 900 bloques. Las pruebas automáticas cubren la lectura del calendario anterior, los bloqueos, el reintento y el guardado del formulario. Prueba humana de la interfaz: **No probado**. [Ajustes y prueba](docs/feedback/programacion_0_1_92.md).

**0.1.91 · Grietas del Vacío.** El BDS pacífico registró impactos cuerpo a cuerpo y de flecha sobre un núcleo de 500 HP. Se comprobó la restauración de los dos volúmenes tras reiniciar el servidor desechable. Controles, iluminación y ritmo en el cliente del jugador, **No probado**. [Guion y evidencia](docs/feedback/grietas_0_1_91.md).

**Estudio R4 · portal en el suelo.** Abertura y brillo bajo el borde del terreno por petición del jugador. Revisión en Minecraft: **No probado**. [Vistas](previews/grietas_del_vacio/revision_04/README.md).

**Estudio R3 · portal exterior.** Fractura ramificada con un corte continuo en el terreno. Render de tres vistas y giro de cámara. Prueba en Minecraft: **No probado**. [Comparación con R2](previews/grietas_del_vacio/revision_03/README.md).

**Estudio R2 · Grietas del Vacío.** Se comprobaron sobre la malla el apoyo y el espacio de paso en ambas escaleras y en las entradas de ambos cuartos. Altar cotejado con R1. Recorrido y salto en Minecraft: **No probado**. [Vistas y vídeo](previews/grietas_del_vacio/revision_02/README.md).

**Estudio R1 · Grietas del Vacío.** Portal y mazmorra pendientes de aprobación visual. Impulso Cinético alcanzó 2,50 y 3,50 bloques desde el suelo en BDS aislado. Controles en cliente: **No probado**. [Recorrido](previews/grietas_del_vacio/revision_01/README.md) · [Medición](addon/estudios/grietas/ensayo.md).

**0.1.90 · Por validar.** Modelos R1 aprobados por el usuario. En BDS aislado las dagas y la guadaña acertaron en las mismas tres posiciones que la espada de netherita y fallaron al desviar la mira. Prueba humana de esta versión: **No probado**. [Detalle y prueba breve](docs/feedback/equipo_astral_0_1_90.md).

**0.1.89 · Por validar.** Ensayo de descripción, conservación de datos y combate en BDS. Resultado del jugador: **No probado**. [Resultados y guion](docs/feedback/equipo_astral_0_1_89.md).

## 0.1.88 · Los cuatro ataques contra Protección IV

El jugador solicitó subir de nuevo el daño y eligió 3–4 corazones con Protección IV en cada pieza. El usuario acotó la mejora PvP al equipo de los colosos. En BDS con Filo V contra netherita con Protección IV, la espada quitó 0,86 corazones, el báculo 0,94 y el martillo 1,03. Resultado del jugador para este lote: **No probado**. [Mediciones y prueba breve](docs/feedback/colosos_proteccion_iv_0_1_88.md).

## 0.1.87 · Balance de combate

Reproducidos los puños de Geoda de 6 HP incluso contra Protección IV en 0.1.86. Lote con la intensidad alta y bonos de cuatro piezas aprobados por el usuario. Prueba humana del nuevo balance: **No probado**. [Balance, medidas y prueba breve](docs/feedback/balance_colosos_0_1_87.md).

## 0.1.86 · Video armaduras

0.1.85 [ind]: el jugador confirma daño en todas las habilidades y acepta el resto de ajustes. Señala que el fragmento aún se cocina y solicita vista trasera durante la inmersión. Resultado en cliente de los dos cambios de 0.1.86: **No probado**. [Vídeo, cambios y prueba breve](docs/feedback/equipo_colosos_0_1_86.md).

## 0.1.85 · Revisión de Test armaduras 1 y 2

El jugador reporta cuatro fallos en 0.1.84: cobertura al caminar, discrepancias en los dos gestos, falta de daño con Quitina e iconos repetidos. Aprueba el aspecto de la armadura de Quitina. La comprobación del lote corregido en cliente está **No probada**. [Revisión de los dos vídeos y prueba breve](docs/feedback/equipo_colosos_0_1_85.md).

## 0.1.84 · Equipo de Geoda y del Ciempiés

Dos sets de cuatro piezas, dos armas, sus dos aleaciones y las diez ofertas del Herrero. La aprobación del jugador corresponde al estudio. Cliente PC y móvil **No probado**. [Controles y resultados técnicos](docs/feedback/equipo_colosos_0_1_84.md).

## Equipo de los colosos · Preview de quitina R4

Se cerraron las uniones de brazos, cintura y sienes. Las siete vistas del maniquí dieron cero píxeles expuestos en las zonas protegidas. Cliente **No probado**. [Estudio y resultados](previews/equipo_colosos/revision_04/README.md).

## Equipo de los colosos · Preview R3

Corregido el movimiento de la mano al recuperar el martillo en ambas cámaras y cerrada la cobertura del pie y el tobillo en las botas de quitina. Pendiente de revisión del jugador. Cliente **No probado**. [Vídeo y comparación](previews/equipo_colosos/revision_03/README.md).

## Equipo de los colosos · Preview R2

El jugador aprobó el aspecto general y el modelo del báculo. Se ajustaron las piernas de Geoda, las placas traseras de las botas del Ciempiés, la orientación del martillo y la animación de ataque del báculo. Revisión visual pendiente. [Comparativas y vídeo](previews/equipo_colosos/revision_02/README.md).

## Equipo de los colosos · Preview R1

Cuatro modelos editables en Blockbench y dos propuestas de lingote a partir de los moodboards. El estudio muestra cada armadura equipada, las dos armas en mano y una toma de cada habilidad desde ambas cámaras. Pendiente de aprobación visual. Prueba en cliente **No probado**. [Láminas y vídeo](previews/equipo_colosos/revision_01/README.md).

## 0.1.83 · Integración de los cuatro ataques

El jugador dio por buenas ambas criaturas en 0.1.82 y aprobó los clips y partículas R2. La nueva entrega incorpora esos ataques al recorrido. El jugador vio todos los ataques de la geoda [ind]. En solitario no se activó el latigazo natural del ciempiés, que requiere dos jugadores. El ensayo manual del giro y su activación en multijugador quedan por probar en cliente. [Guion y resultados técnicos](docs/feedback/colosos_0_1_83.md).

## Estudio de los cuatro ataques · Partículas R2

El usuario aprobó los cuatro movimientos R1. La R2 refuerza el humo del desplome y el chorro de arena de la emboscada, y toma los colores de las partículas de los dos atlas aprobados. Efectos en revisión visual. [Cuatro vídeos de estudio](previews/colosos_errantes/ataques_r02/README.md).

## 0.1.82 · Daño de los colosos y patas de la geoda

El usuario considera satisfactoria la marcha de la 0.1.81 salvo la separación de las patas de la geoda en pendiente. Se limitó la extensión de cada pata desde la cadera y se añadió daño al contacto de las dos animaciones ofensivas existentes. Prueba visual en cliente **No probado**. [Prueba y evidencia](docs/feedback/colosos_0_1_82.md).

## 0.1.81 · Fluidez de los colosos

El usuario considera satisfactorio el apoyo en la 0.1.80 y señala temblor durante la marcha. La nueva versión interpola los apoyos entre las actualizaciones del servidor. Prueba visual en cliente **No probado**. [Evidencia y prueba breve](docs/feedback/colosos_0_1_81.md).

## 0.1.80 · Apoyo de patas y segmentos

El jugador observó que los colosos ya avanzan mejor y aportó vídeo de la separación con el suelo en la 0.1.79. Se ajustaron los contactos de las dos especies. Apariencia en cliente **Por validar**. [Evidencia y prueba breve](docs/feedback/colosos_0_1_80.md).

## 0.1.79 · Marcha en subidas y bajadas

El vídeo actualizado muestra al ciempiés detenido ante un escalón de arena. Se corrigió el apoyo sobre pendientes y la elección de desvíos. Marcha en cliente **Por validar**. Alto horno **Pasa [ind]** según el jugador, dispositivo sin indicar. [Prueba de las laderas](docs/feedback/colosos_0_1_79.md).

## 0.1.78 · Revisión de la duna y la ladera

El usuario reportó mejoras en los aspectos anteriores. En el vídeo actualizado se ve el cuerpo del ciempiés dentro de la duna y la retirada de la geoda con el aviso de omisión. El lote corrige la marcha durante acciones y la selección de columnas para petrificar. PC y móvil: **No probado** en esta versión. [Grabación y prueba breve](docs/feedback/colosos_0_1_78.md).

## 0.1.77 · Revisión de Colosos.mp4

En la grabación se ve un flanco del ciempiés sin apéndices y el horno común produce geoda. En el paquete nuevo, la vista de estudio muestra los dos lados. La sonda de Bedrock comprobó cada umbral, el orden de la entrega y las estaciones de fundición. Percepción del paso, del daño y de la sacudida en cliente: **No probado**. [Cambios y prueba breve](docs/feedback/colosos_0_1_77.md).

## 0.1.76 · Rechazo de invocación en la sabana

En «Colosos» el operador despejó suelo y volvió a recibir el mismo aviso. En una copia del mundo, ambas especies y las dos duraciones iniciaron la marcha en la zona del vídeo. La sonda de protecciones encontró una salida detrás y conservó tres esmeraldas en un cofre. Pasaron 692 pruebas del addon y 14 de infraestructura. Prueba con cliente de esta versión pendiente. [Prueba y evidencia](docs/feedback/invocacion_colosos_0_1_76.md).

## 0.1.75 · Integración de los colosos

Los modelos R4 y R7 pasan al parche con sus atlas y once clips. Se corrigió la selección de suelo sumergido detectada en la sonda. En BDS aislado se observaron el recorrido corto, umbrales, ambos productos de horno y la retirada con limpieza de la formación. Se verificó la reanudación y cancelación tras reinicio. El servidor compartido abrió el puerto con Sports 1.10.50 y Venue 0.1.75. [Comprobación del despliegue](evidencias/0.1.75/despliegue.txt). **Por validar** visualmente y en combate con clientes. [Guion y evidencia](docs/feedback/colosos_errantes_0_1_75.md).

## Coloso de Geoda R7 · enredaderas pintadas

El usuario acepta los cuernos de R6. Los tallos y hojas pasan de 30 cubos a motivos pintados sobre los flancos. Se compararon los once tramos de cuerno y sus texturas, los cinco clips y la jerarquía de huesos con R6. Revisión visual pendiente. Bedrock: **No probado**. [Vista completa y detalle comparativo](previews/coloso_geoda/revision_07/enredaderas.png).

## Criaturas y materiales cocinados · Ciempiés R4 y Coloso R6

El usuario acepta los fragmentos crudos de ambas criaturas. En estudio, el ciempiés toma los tonos tierra de la quitina y el coloso incorpora musgo, enredaderas y cuernos de piedra marfil. Los iconos cocinados y sus nombres de trabajo son propuestas visuales pendientes de aprobación. Los dos iconos crudos y los once clips coinciden con los anteriores. Prueba en Bedrock pendiente. [Ciempiés y placa](previews/ciempies_astral/revision_04/criatura_y_coccion.png) · [Coloso y geoda](previews/coloso_geoda/revision_06/criatura_y_coccion.png).

## Materiales exclusivos · Ciempiés R3 y Coloso R5

Propuestas de estudio para el Fragmento Quitinoso del Desierto (placa ámbar curvada) y el Fragmento Lítico de Geoda (piedra verde musgo con veta crema). Cada lámina compara los dos iconos de 16 × 16 con el fragmento astral del meteorito. Los seis clips del ciempiés y los cinco del coloso coinciden con los de sus modelos anteriores. Aprobación visual pendiente. Resultado en Bedrock: **No probado**. [Ciempiés](previews/ciempies_astral/revision_03/material_y_fragmento.png) · [Coloso](previews/coloso_geoda/revision_05/material_y_fragmento.png).

## Ciempiés Astral R2 · ajuste de velocidad y mordisco

El usuario pide acelerar la marcha y dar más presencia al ataque. El ciclo pasa de 5,60 a 4,48 s. Los apoyos tienen roces de arena y el cierre de las pinzas dispara dos capas de impacto. El mordisco dura 1,80 s, con preparación lateral, embestida y retroceso. Por validar en estudio. [Vídeo actualizado](previews/ciempies_astral/revision_02/ciempies_astral.mp4).

## Ciempiés Astral R2 · marcha en S, mordisco y entrada bajo la arena

El usuario reporta parpadeo en la R1 y pide rehacer la marcha y la retirada y añadir el ataque. Se corrigieron superficies coincidentes en el modelo y se separaron el mordisco visual y la sacudida. Marcha baja con 26 patas articuladas, enterramiento por una trayectoria común y prueba de estudio con cámara en movimiento. **Por validar** visualmente. [Vídeo y comprobaciones](previews/ciempies_astral/revision_02/README.md).

## Ciempiés Astral R1 · estudio visual

El usuario acepta por ahora la R4 del Coloso de Geoda y pide mantener su estilo. Primera maqueta del Ciempiés con trece placas articuladas, veintiséis patas y cuatro clips de estudio. Referencias revisadas: vídeo del Ciempiés, moodboard de criaturas y ficha del evento. Comprobaciones de jerarquía, UV, tiempos y apoyo en estudio. **Por validar** visualmente. [Lámina y vídeo](previews/ciempies_astral/revision_01/README.md).

## Coloso de Geoda R4 · lomo ovalado

Borde dorsal un 20 % más estrecho entre centros laterales y con el mismo largo. Las once raíces de cristal entran en la base de roca. Controles de jerarquía y de los cinco clips completados en estudio. Por validar visualmente. [Comparación con R3](previews/coloso_geoda/revision_04/comparacion.png).

## Coloso de Geoda R3 · cuernos, marcha y polvo

El jugador percibió la marcha fuera de sincronía en el vídeo anterior. La nueva toma lateral arranca antes del primer apoyo. Se detecta el aterrizaje por suela y se comparte ese fotograma entre el audio, el polvo y la vibración. La pisada sísmica levanta polvo terroso. Simplificados los dos cuernos de 25 y 15 tramos a 7 y 4. Por validar en estudio. [Vídeo y detalle](previews/coloso_geoda/revision_03/README.md).

## Coloso de Geoda R3 · ojos y pisadas de estudio

Ojo intermedio entre R1 y la corrección anterior. Preview con polvo, sonido y temblor de cámara sincronizados con ocho apoyos de marcha y un impacto de las patas delanteras. Fotograma del impacto y pista AAC revisados. Por validar visualmente por el usuario. [Vídeo y comparación](previews/coloso_geoda/revision_03/README.md).

## Coloso de Geoda R3 · cabeza y expresión

Hocico afinado, frente inclinada, cejas sobre los ojos turquesa y bases de los cuernos ensanchadas. El atlas y los cinco clips coinciden con R2. La revisión técnica de jerarquía, cubos y animaciones pasó en estudio. **Por validar** visualmente por el usuario. [Comparación y vídeo](previews/coloso_geoda/revision_03/README.md).

## Coloso de Geoda R2 · estudio de silueta y textura

Rehechos los flancos, el pecho y la grupa, con sombreado propio para vientre, cara y patas. Se conservan los cinco clips de R1. Comprobaciones de jerarquía, tiempos y apoyo de las patas sin avisos en el estudio. Por validar visualmente. [Vista comparativa y vídeo](previews/coloso_geoda/revision_02/README.md).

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

## Sin nueva versión · Herrero R4, distribución y textura para revisión

Herrero.mp4 actualizado (77,350066 s): usuario considera mejor el campamento de bloques y solicita redistribución y nueva textura previa a integración. Preparados 30 bloques: forja un bloque atrás, herrero/yunque/afiladora delante, un barril de esquina y retirada de mesa/loseta. Adelantar yunque confirmado expresamente para conservar puesto y evitar solapamiento. Carpa intacta.

Textura R4 editada en Blockbench con UV por cara, detalle de ropa/cuero/metal y cara vanilla conservada; mismos 33 cubos, rig y animaciones. 198 caras opacas con UV dentro de atlas; 358 protegidos intactos. [Preview para aprobación](previews/herrero/revision_04/index.html). **Textura Por validar.** Distribución preparada, aún sin conectar al runtime. BP/RP, paquete y servidor permanecen en 0.1.67; no se publica hasta la confirmación solicitada. [Informe](docs/feedback/herrero_distribucion_textura_r4.md). Ningún hito Hecho.

## 0.1.67 · Campamento vanilla y textura del herrero

El usuario acepta dimensiones/distribución en Herrero.mp4 (47,916733 s), pero rechaza la representación como entidades y su acabado. R3 sustituye la carpa y estaciones por 33 bloques vanilla; un solo NPC. Textura del herrero con texeles oficiales, detalles astrales y dimensiones conservados; contacto de martillo ajustado al yunque nativo. Estaciones cerradas en este lote visual, sin forja pública, santuario, calendario ni armaduras. [Guion](docs/feedback/herrero_bloques_0_1_67.md).

Registro independiente previo a cada escritura, retirada inversa/manual/tras reinicio. Se preservan bloques ajenos y contenedores con objetos; la retirada de estos últimos espera a que se vacíen. Entrada de jugador durante colocación cancela y recupera. Un fallo reproducido en BDS por conexiones automáticas de valla quedó corregido con comparación de material/estados estables y regresión.

641 pruebas pasan; 82 JSON/195 archivos. Sonda BDS aislada: 33 bloques, un NPC, ningún campamento entidad; cofres previos y contenido de barril preservados; retirada manual y tras reinicio. 11 archivos existentes cambiados, 182 idénticos, 2 nuevos y 3 RP retirados. 939 archivos protegidos sin cambios, incluidos arte R1/R2, armas, paquetes anteriores y Sports. **Por validar en cliente; ningún hito Hecho.** [Evidencias](evidencias/0.1.67/README.md).

Instalada y verificada en el servidor compartido: Sports 1.10.50 intacto, carga sin errores nuevos y TCP 19132 abierto. Los 195 archivos coinciden entre compilado, paquete, aislado y compartido. Respaldo `venue/integracion_servidor/respaldos/20261205_005748_413051476`. SHA `a34752889f38ca01e320909f306ff6ed842885d0fb5f6fd2e45be758d47c3ae9`. Aspecto de R3 **No probado** en cliente.

## 0.1.66 · Herrero y campamento: integración visual de R1 aprobada

El usuario aprueba el arte R1 y pide verlo en Minecraft. R2 añade la preview desde Desarrollo: campamento y NPC separados, sin suelo artificial, sin escritura de bloques/inventario, atravesables y sin forja pública ni santuario. Martillado y chispas comparten reloj nativo; se conserva el PNG, la geometría relativa y las curvas aprobadas. Una escena como máximo, retirada manual y tras recarga. Armaduras fuera de alcance. [Guion único](docs/feedback/herrero_visual_0_1_66.md).

634 pruebas pasan; 85 JSON/196 archivos. BDS aislado confirma creación, duplicados, cofre preservado, daño bloqueado, retirada parcial/manual, 196 bloques intactos y recarga. 5 archivos anteriores cambiados, 177 idénticos y 14 nuevos. Arte R1 y armas conservados. **Integración Por validar; ningún hito Hecho.** Despliegue e integridad en [evidencias](evidencias/0.1.66/README.md). Las pruebas técnicas no validan el aspecto en cliente.

Instalada y verificada en servidor compartido: Sports 1.10.50 intacto, carga de Venue sin errores nuevos y TCP 19132 abierto. Los 196 archivos coinciden entre compilado, paquete, aislado y compartido. Respaldo `integracion_servidor/respaldos/20261204_211514_712135567`. SHA `4853ff619bd4d82659181b1fefa09961bc51c12d346b9e08f9c9d805193ccb32`.

## Sin nueva versión · Herrero y campamento, estudio R1 · 2026-12-04

Usuario pide dejar Dagas como están y continuar con `herrero_warland.md`; posteriormente autoriza preview del NPC y campamento, sin armaduras. Arma.mp4 más reciente (8,806500 s) revisado; no se extiende su aceptación ni se declara ningún hito Hecho.

[R1 de estudio](previews/herrero/revision_01/README.md): modelos editables de Blockbench, atlas pixelado original, distribución aproximada 7 × 7, vistas general/frente/espalda/planta y vídeo de martillado de 6,4 s. Ciclo de 1,6 s con chispas breves. Suelo, fuego y chispas son maqueta; no se decide aplanar terreno ni se integran lógica, forja pública o santuario.

Comprobaciones MCP de referencias, dimensiones y animación sin errores ni avisos en las puertas aplicadas; atlas/exportaciones revisados. No sustituyen validación de Bedrock. **Diseño visual Por validar; revisión del usuario No probado.** Fuentes y [comprobaciones](models_src/herrero/revision_01/comprobacion.json) fuera del addon. No se modifican BP/RP, código de juego, paquetes publicados, servidor ni Sports; 0.1.65 sigue vigente.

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

## 0.1.54 · aspecto del Arco de Horizonte

**Confirmación posterior del usuario:** «ya esta perfecto el arco». Aspecto de0.1.54 **Pasa [ind]**, sumado a las habilidades y forja con encantamientos aceptadas antes. Dispositivo y casos individuales de TP/móvil/multijugador no especificados; no se extiende la confirmación a esos subcasos. Ningún hito declarado Hecho.

Usuario confirma habilidades y forja con encantamientos de0.1.53 **Pasa [ind]**, en el alcance reportado. Se revisa `Arma.mp4` (438,2334s): muestreo general y carga152–168s. Nueva flecha de carga basada en máscara vanilla, con asta normal y acentos turquesa; escala15/13 (+15,4%) para igualar altura nominal del arco vanilla. Reposo PNG, posiciones/rotaciones, BP, habilidades, forja y otros ítems intactos. Fuente R2 nueva; R1/paquetes inmutables conservados. **Aspecto Por validar; ningún hito Hecho.**

567tests pasan; BDS aislado carga sin errores de contenido/script.70JSON/173archivos,7modificados y166iguales. [Guion visual único](docs/feedback/aspecto_arco_0_1_54.md) · [Evidencia](evidencias/0.1.54/README.md).

Instalada el03/12 a las21:40. **173 archivos iguales** entre compilado, paquete, aislado y compartido; **1202 protegidos intactos**. Venue0.1.54 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_214031_48172355`. SHA `86c96e228c59ff1bbefb6ccb3abdedbcedfe51d974b3618dec84efb586600f07`.

## 3 de diciembre de 2026 · Arco0.1.53 y resultados anteriores

Usuario acepta prueba breve0.1.52 y coste/espera al cambiar de arma: **Pasa [ind]**. Confirma transferencia de **Irrompibilidad/Filo en ambas armas**: Pasa [ind], niveles/dispositivo no especificados. Reconexión: «Volvió a empezar completa», **Falla [ind]** respecto a preservar restante; incidencia de primera pareja pendiente, no corregida en este lote.

Arco autorizado e implementado: disparo/flecha nativos, gravedad25% con40bloques acumulados, Anclaje agachado radio3/3s/14s/12durabilidad, HUD, recursos R1 y forja de muestras con recibos antiguos compatibles. **Por validar en cliente**. 567 tests y sonda BDS aislada pasan; metadata de7 encantamientos y gravedad/restauración verificadas sin Player. 70JSON/173archivos;26nuevos/modificados y147iguales. Dos revisiones de Codex aplicadas. [Guion único, límites y resultados](docs/feedback/arco_horizonte_0_1_53.md) · [Entrega verificada](evidencias/0.1.53/entrega_verificada.json). Dagas, forja personal y PvP regional pendientes; ningún hito Hecho.

Instalada el03/12 a las21:21. **173 archivos iguales** entre compilado, paquete, aislado y compartido; **1188 archivos protegidos intactos**. Venue0.1.53 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_212138_324944191`. SHA `c59bb9af82db0229373099f1959945cfec664eccb507f54c8caec6b5ebb3e2b8`.

## 3 de diciembre de 2026 · ataque general0.1.52

Usuario acepta HUD y separación del daño0.1.51 **Pasa [ind]**. Nueva petición: que0,70s empiece al atacar también al aire. Implementado `playerSwingStart`, reserva única por movimiento/daño del tick, inicio nativo una vez y guard de daño conservado. Gestos de uso/interacción y Lanza excluidos. **Ampliación al aire Por validar**, sin hito Hecho. 550 tests y sonda nativa con reserva al aire programática pasan; input/animación siguen pendientes. [Informe, guion breve y próximos puntos](docs/feedback/ataque_general_guadana_0_1_52.md).

Instalada el 03/12 a las20:47. **159 archivos iguales** entre compilado, paquete, aislado y compartido; **1185 protegidos intactos**. Sports1.10.50 y Venue0.1.52 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_204702_89565054`. SHA `64de526aff3349245c4b3c66ba0257a4573648391192a429cefe2b1bb5c9de37`. [Verificación](evidencias/0.1.52/entrega_verificada.json).

## 3 de diciembre de 2026 · HUD y cadencia 0.1.51

Arma.mp4 confirma ausencia de HUD; consulta al servidor encuentra etiqueta `warland_blue`. Venue ocultaba mensajes por equipo incluso fuera de cancha: eliminada esa condición sin borrar etiquetas ni tocar Sports. HUD renueva cada 20 ticks y conserva cuenta por segundos. Usuario precisa que falla la pausa **0,70 s entre golpes**, no la recarga14s: guard antes de daño por jugador, duración del componente nativo14ticks, más startCooldown tras golpe confirmado. Barrido secundario, imbuido, Lanza y arte conservados. **Corrección Por validar; ningún hito Hecho.** 542 tests y sonda de cancelación nativa sin Player pasan. [Informe y guion](docs/feedback/revision_hud_cadencia_0_1_51.md).

Instalada el 03/12 a las 20:17. **159 archivos iguales** entre compilado, paquete, aislado y compartido; **1183 protegidos intactos**. Sports 1.10.50 y Venue 0.1.51 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_201749_980611334`. SHA `1a308069e3d094bd5de7df66538257c7daf0d3a4c27baed91b27c2b75d6fda6e`. [Verificación](evidencias/0.1.51/entrega_verificada.json).

## 3 de diciembre de 2026 · UX móvil y recargas 0.1.50

El usuario confirma funcionamiento general de Lanza/Guadaña **Pasa [móvil]** en la versión anterior; no especifica teléfono/esquema de control ni confirma cada subcaso pendiente. Implementado: botón contextual desactivado en ambas, cuenta regresiva por segundo sobre experiencia, visible junto con drenaje/carga/resultados; reintentos no envían tiempo al chat. Plazos persistentes, costes, animaciones y combate conservados. **Nueva UI Por validar; ningún hito Hecho.** 535 tests y carga BDS aislada pasan; 63 JSON/158 archivos; siete archivos de paquete cambian, 151 intactos. [Informe y guion breve](docs/feedback/revision_ux_armas_0_1_50.md).

Instalada el 03/12 a las 19:58. **158 archivos iguales** entre compilado, paquete, aislado y compartido; **1181 archivos protegidos intactos**. Sports 1.10.50 y Venue 0.1.50 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_195835_420916447`. SHA `566f027be8583c1b6834e03fb94ffc6256b69008eb75c1426cf814d06b421539`. [Verificación](evidencias/0.1.50/entrega_verificada.json).

## 3 de diciembre de 2026 · Recuperación del meteorito 0.1.49

Incidencia `meteor_132`: error `cleanup-target` durante preparación. Reproducido en agua/lava: fragmento recolocado con dos políticas de retirada incompatibles. Corregido productor; validación estricta intacta. 531 tests pasan y ciclo/limpieza de ladera mojada en BDS aislado confirmados. Reinicio compartido lee fase `survey`, cero celdas, sin escrituras ni impacto; recuperación normal y consulta posterior **Sin evento activo**. **Servidor recuperado; reintento de cliente Por validar; ningún hito Hecho.** [Informe](docs/feedback/incidencia_cleanup_target_0_1_49.md).

Instalada a las 18:28: 158 archivos iguales entre compilado, paquete y ambos servidores; 1179 protegidos intactos. Sports 1.10.50 y Venue 0.1.49 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_182752_403359960`. SHA `99e1fca8696556497541d4fc144d86bee702d06ab818f5e5f1340b3f6b60796d`. [Verificación](evidencias/0.1.49/entrega_verificada.json).


## 3 de diciembre de 2026 · Caída Lenta 0.1.48

Tras revisar el nuevo Arma.mp4 (69,583 s), se aplica la petición del usuario: Caída Lenta del Pulso **60→30 ticks (1,5 s)**. Impulso y Guadaña conservados. 529 tests pasan; 63 JSON / 158 archivos. Solo configuración y tres archivos de versión difieren, 154 iguales. Sonda nativa comprueba 30 ticks de Caída Lenta y 60 de Wither; sin validación de cliente. **Por validar; prueba breve No probado; ningún hito Hecho.** [Informe y único caso](docs/feedback/revision_armas_0_1_48.md) · [Evidencia](evidencias/0.1.48/README.md).

Instalada el 03/12 a las 17:56. **158 archivos idénticos** entre compilado, paquete, aislado y servidor compartido; **1169 archivos protegidos intactos**. Venue 0.1.48 y Sports 1.10.50 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_175613_803333172`. SHA `0cb22825fbcaf7d4a896c35e0243488e4fbcf06f795d2b376bdd6863af7be387`. [Verificación](evidencias/0.1.48/entrega_verificada.json).


## 3 de diciembre de 2026 · Pulso y reacción de daño 0.1.47

Usuario reporta mejora visual de 0.1.46 [ind] y solicita más elevación y reacción al sacrificio. Pulso vertical 0,35→1,0; sonda en vaca: 0,91→5,92 bloques en espacio libre. Guadaña: cuatro daños nativos de 1 HP cada 4 ticks; con Absorción, por decisión expresa, conserva siempre coste en vida roja mediante resta directa y reacción cosmética. Corazones dorados/efecto conservados; total 4 HP, recarga 14 s, carga 5 s y FP/TP aceptadas intactas. [Informe y prueba breve](docs/feedback/revision_armas_0_1_47.md).

529 pruebas automáticas pasan; BDS aislado confirma daño repetido, coste con armadura/Resistencia, preservación de los ocho HP dorados y trayectoria. Sin Player ni render: **Por validar; P1–P4 No probado; ningún hito Hecho.** 63 JSON / 158 archivos; siete cambios y 151 iguales. [Evidencia](evidencias/0.1.47/README.md).

Instalada el 03/12 a las 17:50: **158 archivos idénticos** entre compilado, paquete, aislado y servidor compartido. **1145 archivos protegidos intactos**. Venue 0.1.47 y Sports 1.10.50 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_175000_174778606`. SHA `f8f3b425722808660c6fdbc2babbad775cbaceb801ae346b8eb8deda1f3847b9`. [Verificación](evidencias/0.1.47/entrega_verificada.json). Cliente Por validar.


## 3 de diciembre de2026 · Habilidades y drenaje0.1.46

Usuario acepta TP0.1.45 y autoriza señales de habilidades + lote funcional; añade drenaje visible de vida. Implementado4×1HP cada4ticks, sin carga hasta completar,5s desde pago completo, cooldown14s desde inicio. Abortos conservan cooldown/HP consumidos, sin sacrificio letal. Pulso turquesa, señales de carga/objetivo y HUD más explícitos; cede a Sports/cámara. FP/TP y arte exactos de0.1.45. [Informe](docs/disenos/habilidades_y_lote_0_1_46.md).

522 pruebas pasan; sonda API BDS1.26.62.1 pasa sin Player.62 JSON/157 archivos;13 cambios,144 idénticos. El primer test de contador falló por observar antes del refresco; corregida expectativa de muestreo, sin alterar tiempos del juego. **Estado: habilidades/drenaje y lote humano Por validar; H01–H08 No probado; ningún hito Hecho.** [Guion único](docs/pruebas/PRUEBA_HABILIDADES_0_1_46.md) · [Evidencia](evidencias/0.1.46/README.md).

Instalada el 03/12 a las 17:29: **157 archivos idénticos** entre compilado, paquete, aislado y servidor compartido; **1134 archivos protegidos intactos**. Venue 0.1.46 y Sports 1.10.50 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_172859_969679781`. SHA `30fe728b5683ae1a6d0b0a631b84c9418630996f6227f1826a6e512b80271a89`. [Verificación](evidencias/0.1.46/entrega_verificada.json). Cliente pendiente del guion único.


## 3 de diciembre de2026 · Ataque TP0.1.45

Usuario confirma fluidez FP0.1.44 y reporta TP diferente en nuevoArma.mp4 de3,9665s. R20 corrige solo el barrido TP: orientado por delante, compensación matricial del swing nativo y agarre conservado. FP, reloj, reposos, arte y combate intactos. [Informe, prueba y siguientes pasos](docs/disenos/tercera_persona_guadana_0_1_45.md).

511 pruebas del addon y6 de fuente pasan;61 JSON/156 archivos. 5 archivos de paquete cambian (2 RP y3 de versión),151 idénticos. **Estado: TP Por validar; FP0.1.44 Pasa [ind] conservada; ningún hito Hecho.** [Evidencia](evidencias/0.1.45/README.md).

Instalada el03/12 a las17:08: **156 archivos idénticos** entre compilado, paquete, aislado y servidor compartido; **1115 archivos protegidos intactos**. Venue0.1.45 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_170811_616596539`. SHA `47741cb241e168e78d9742138f0ab509a14bd82632666c7490173b06f4826d81`. [Verificación](evidencias/0.1.45/entrega_verificada.json).


**Confirmación del usuario:** «Ya esta bien, sigue con los primeros 2 puntos». Ataque TP0.1.45: **Pasa [ind]**, por reporte directo. Se conserva FP aceptada. No confirma automáticamente el resto de controles, costes, recargas o casos multijugador. Autoriza mejorar señales de habilidades y preparar/ejecutar las comprobaciones posibles del lote funcional.


## 3 de diciembre de 2026 · Fluidez por fotograma 0.1.44

Usuario reporta fluidez insuficiente en 0.1.43. Comparada lanza vanilla: clip adicional hit con 5 claves/0,5 s; ataque principal mediante variables/controlador, sin inventar su número total de claves. R19 conserva las 121 claves/poses R18 y cambia solo avance visual a delta_time, disparado/cancelado por ataque nativo. Mismos 0,70 s, 180°, fases, reposos, arte y combate. [Informe y prueba](docs/disenos/fluidez_vanilla_0_1_44.md).

507 pruebas pasan; 61 JSON/156 archivos verificados. Solo 5 archivos del paquete difieren (2 visuales +3 de versión). **Estado: Por validar en cliente; causa exacta del entrecortado no demostrada; ningún hito Hecho.** [Evidencia](evidencias/0.1.44/README.md).

Instalada el 03/12 a las 16:54: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1105 archivos protegidos intactos**. Venue 0.1.44 y Sports 1.10.50 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_165447_520002854`. SHA `70921b25c1e7f2cf1db7dd5f305e18292c95bbc6759a102ffa192a2ef9fc7cc9`. [Verificación](evidencias/0.1.44/entrega_verificada.json).


**Confirmación del usuario · 3 de diciembre de 2026:** «Ahora si». Fluidez visual de la guadaña 0.1.44: **Pasa [ind]**, por reporte directo. Dispositivo, modo gráfico y subcasos del guion no especificados en esta confirmación; no se extiende a spam, cambio de ítem, TP, efectos ni multijugador. No declara ningún hito Hecho.


## 3 de diciembre de2026 · Suavizado Guadaña0.1.43

Usuario reporta mejora y pide más claves tras nuevoArma.mp4. R18 aumenta101→121 claves por canal y aplica Catmull-Rom, conservando función objetivo/fases180° y0,70s. Mismos reposos, BP, efectos, arte y combate. [Informe y prueba](docs/disenos/suavizado_guadana_0_1_43.md).

502 pruebas del addon y6 de fuente pasan. Comparación numérica mejora fidelidad entre claves, no acredita FPS ni cliente. Solo animación y3 archivos de versión difieren de0.1.42. **Estado: ajuste de fluidez Por validar; ningún hito Hecho.** [Evidencia](evidencias/0.1.43/README.md).


## 3 de diciembre de2026 · IntegraciónR17 y creativo, 0.1.42

Usuario aprueba vídeoR17 y pregunta por corrección de bloques. Se integra tumbar/barrer180°/recuperar exactamente desdeR17 y can_destroy_in_creative=false. Solo creativo; supervivencia no se intercepta. Daño, cooldown, efectos, arte, reposos, Lanza y combate intactos. [Informe y prueba](docs/disenos/integracion_r17_0_1_42.md).

501 pruebas pasan;61 JSON/156 archivos. Solo animación/BP de Guadaña y3 archivos de versión difieren de0.1.41. **Estado: R17 aprobada en vídeo; integración y bloqueo Por validar en cliente; ningún hito Hecho.** [Evidencia](evidencias/0.1.42/README.md).


Instalada el03/12 a las16:40: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1148 archivos protegidos intactos**. Venue0.1.42 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_164008_221488950`. SHA `ba45bc921801fc5ab7cb66a28900e6e8fa2299135e8ff73ebb69b17ffad7b79a`. [Verificación](evidencias/0.1.42/entrega_verificada.json).


## 3 de diciembre de2026 · Revisión R17, sin integración

Usuario acepta dirección del movimientoR16 y pide tumbar primero el arma, barrer180° en horizontal y volver. R17 nueva en Blockbench; vídeo frontal/superior a velocidad normal y lenta, sin efectos. Seis pruebas de estudio pasan, incluyendo horizontalidad/180° medidos desde export; primer/último fotograma idénticos en ambas vistas. [Revisión y vídeo](docs/feedback/revision_guadana_r17.md).

**Estado exacto:** propuestaR17 Por validar y pendiente de aprobación antes de integrar.0.1.41 sigue instalada; regla de bloques por precisar; ningún paquete nuevo ni validación de cliente ni hito Hecho.


## 3 de diciembre de2026 · Revisión R16, sin integración

Usuario reporta barrido parecido y cambio a mitad; pide vídeo antes de añadir al juego. Se crea fuente nueva en Blockbench: menos giro de la cara, mayor recorrido lateral continuo, reposos exactos. Vídeo9,5s normal/lento con cámara fija, sin efectos ni brazo vanilla. Seis pruebas de estudio pasan; inicio/final del render idénticos y1271 archivos protegidos intactos. Se prepara exclusivamente como propuesta can_destroy_in_creative=false; se pregunta alcance de supervivencia. [Informe y vídeo](docs/feedback/revision_guadana_r16.md).

**Estado exacto:** propuesta R16 Por validar y pendiente de aprobación para integrar.0.1.41 sigue instalada; ningún paquete nuevo, ningún resultado de cliente validado, ningún hito Hecho.


## 3 de diciembre de 2026 · Guadaña según referencia desde8s, 0.1.41

Se revisan Arma.mp4 y únicamente8s–final de Gemini. R15 cambia solo offsets attack FP/TP: preparación contenida, cruce a izquierda, inclinación/remate bajo y retorno. No incorpora efectos de la referencia. Cooldown0,70s, reposos aceptados, arte y combate intactos. [Informe, estudio y prueba](docs/disenos/movimiento_referencia_0_1_41.md).

500 pruebas pasan;61 JSON/156 archivos. Solo animación Guadaña y3 archivos de versión difieren de0.1.40. **Estado: nuevo movimiento Por validar; resto de pendientes permanece; ningún hito Hecho.** [Evidencia](evidencias/0.1.41/README.md).


Instalada el03/12 a las16:02: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1083 archivos protegidos intactos**. Venue0.1.41 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_160255_442397157`. SHA `b35e2e69e45a68c440dd83cecab3f583472c14aa9aae8ed5f333977144412a4f`. [Verificación](evidencias/0.1.41/entrega_verificada.json).


## 3 de diciembre de 2026 · Barrido horizontal0.1.40

Inspección comunicada antes de editar y plan aprobado con precisiones: cooldown nativo, una constante, categoría propia, sin planB en script. R14 compensa yaw/lateral por jerarquía y conserva exactamente reposos.0,70s alimenta cooldownattack y swing; fases28/27/45%. Scripts de combate y criterios de secundarios intactos; no se selecciona por lado izquierdo. [Informe, esquema y guion](docs/disenos/barrido_horizontal_0_1_40.md).

499 pruebas pasan;61 JSON/156 archivos. BDS registra categoría personalizada14ticks; lanza23ticks. PREPARE_PASS/RELOAD_PASS sin Player: no acredita bloqueo de spam. **Estado exacto: reposos aceptados; barrido/cadencia Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.40/README.md).

Instalada el03/12 a las15:43: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1058 archivos protegidos intactos**. Venue0.1.40 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_154351_224990922`. SHA `2f63a482f5766a051ccc700952cabae07a1acf6aed3539be634d86800839e551`. [Verificación](evidencias/0.1.40/entrega_verificada.json).


## 3 de diciembre de 2026 · Ataque y efectos0.1.39

Usuario acepta postura0.1.38 [ind] y solicita recogida/golpe vertical/retorno de Guadaña y habilidades más legibles. Interpretación comunicada: arma rígida, no deformación. Implementación R13 con fase pública nativa, sin daño nuevo ni cadencia impuesta. Pulso turquesa direccional, carga violeta y confirmación separada de Wither/barrido. [Diseño, fuentes, límites y guion](docs/disenos/animaciones_habilidades_0_1_39.md).

496 pruebas pasan;61 JSON/156 archivos. BDS aislado PREPARE_PASS/RELOAD_PASS, sin Player. Fuente/poses de reposo idénticas a0.1.38; BP de ítems, estadísticas y texturas intactos. **Estado exacto: postura0.1.38 aceptada [ind]; nuevas animaciones/efectos Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.39/README.md).

Instalada el03/12 a las15:25: **156 archivos idénticos** entre compilado/paquete/aislado/servidor y **1048 archivos protegidos intactos**. Venue0.1.39 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_152554_638463025`. SHA `423b5fd6579b7921711a99f2da05c6b4a65af36b7fab8f919507371b1b3e5e1c`. [Verificación](evidencias/0.1.39/entrega_verificada.json).


## 3 de diciembre de 2026 · Integración aprobada de fino84, 0.1.38

Usuario elige «fino84» del estudioR11. Se integra exactamente−84° sobre eje del mango desdeR9: FP `[-160.67,74.25,79.02]`, posición `[0.66,2.19,0.86]`, escala0,8. TP íntegra de0.1.37 y arte/mecánicas intactos. [Alcance](docs/feedback/integracion_fino84_0_1_38.md).

491 pruebas pasan;57 JSON/151 archivos. Comparación exacta solo permite animación Guadaña y tres archivos de versión. **Estado exacto: vista fino84 elegida; integración Por validar en cliente; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.38/README.md).

Instalada el03/12 a las15:14: **151 archivos idénticos** entre compilado/paquete/aislado/servidor, **1040 archivos protegidos intactos**. Venue0.1.38 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_151434_935200236`. SHA `72d3547cc4f40f04df77411df57a3172456e108864df374d885998afb2351dc7`. [Verificación](evidencias/0.1.38/entrega_verificada.json).


## 3 de diciembre de 2026 · Estudio R11 de perfil FP (sin despliegue)

Usuario aporta referencia y limita el cambio a FP desdeR9. R10 ya corresponde a0.1.37: nuevas variantes enR11 para no sobrescribir historial. Barrido ±60/75/90°, afinado−80/82/84°. Entregadas tres variantes−75/−82/−90; recomendada2. Solo fuentes/estudios y overlays FP de prueba; addon/servidor permanecen0.1.37 intactos. Geometría/TP/textura de las fuentes comparadas conR9; overlays no definen TP. JSON, UUID, eje del mango y archivos protegidos comprobados; no se ejecuta suite funcional porque no cambia código. **Estado: propuestas FP Por validar; overlays No probado en cliente.** [Galería](previews/armas/revision_11/index.html) · [Método/límites y prueba](models_src/items/weapons/revision_11/README.md).

## 3 de diciembre de 2026 · Guadaña0.1.37

Usuario solicita filo hacia delante, tamaño FP mayor y mango sin cruzar la mano en TP. Captura FP y reporte directo TP [ind]; no se infiere dispositivo. R10 cambia giro FP, escala0,8→0,95 y posición TP; conserva textura/geometría/estadísticas y Lanza. [Reporte y prueba breve](docs/feedback/ajuste_guadana_0_1_37.md).

491 pruebas pasan;57 JSON/151 archivos. Solo cambian animación Guadaña y tres archivos de versión. **Estado exacto: Guadaña FP/TP Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.37/README.md).

Instalada el03/12 a las14:51: **151 archivos idénticos** entre compilado/paquete/aislado/servidor y **1000 archivos protegidos intactos**. Venue0.1.37 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_145126_715233148`. SHA `afe3bfff9f61873c3cd85e3ce925dd1f3361ca189b32d90642f83bac1193e4f8`. [Verificación](evidencias/0.1.37/entrega_verificada.json).


## 3 de diciembre de 2026 · Guadaña FP 0.1.36

Inspección comunicada antes de editar. Las nuevas capturas muestran que R8 no resuelve el agarre solicitado. Se aplica pose FP completa y escala0,8 sobre el pivote existente correcto; TP, geometría, textura, BP y demás ítems intactos. No se alteran ataques/partículas en este tramo. [Inspección, valores y ajuste](docs/feedback/ajuste_guadana_0_1_36.md).

491 pruebas pasan;57 JSON/151 archivos. Cuatro archivos cambian en el paquete: animación Guadaña, dos manifiestos y Version.js. Caracterización confirma TP/arte intactos; estudio no valida cliente. **Estado exacto: FP Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.36/README.md).

Instalada el 03/12 a las 14:43: **151 archivos idénticos** entre compilado/paquete/aislado/servidor, **992 archivos protegidos intactos**. Venue 0.1.36 y Sports 1.10.50 cargan sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_144304_142766570`. SHA `e4682186bab5a0d3dd07ddd7d4f1d87be031cf8a78764a3e5cc59bb9ae854faa`. [Verificación](evidencias/0.1.36/entrega_verificada.json).


## 3 de diciembre de 2026 · Ajuste autorizado 0.1.35

Usuario autoriza corregir la inclinación FP restante y después mejorar animaciones de Guadaña y partículas/animaciones de habilidades de ambas armas. Primero se completa la postura actual. Fuente: captura3s de «Armas.mp4»16,91s, identificada en0.1.34.

Un ayudante mide correspondencias; coordinador aplicaFP140→153 en Blockbench, exporta e integra. Homografía inicial descartada al fallar puntos reservados; se adopta estimación afín local con incertidumbre explícita. No se presenta como validación cliente. [Método](models_src/items/weapons/revision_08/README.md).

491pruebas pasan;57JSON/151archivos. Comparación exacta solo permite ese giro y archivos de versión. Sin nueva sonda de forja sobre BP funcional idéntico. **Estado exacto: Guadaña FP Por validar; A2 En desarrollo; Lanza/TP mantienen aceptación visual previa; ningún hito Hecho.** [Evidencia](evidencias/0.1.35/README.md). Prueba de20–30s; animaciones/partículas siguientes siguen Por hacer.

Instalada el03/12 a las14:29: **151archivos idénticos** entre compilado/paquete/aislado/servidor y **984archivos protegidos intactos**. Venue0.1.35 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_142950_732614145`. SHA `2e4b26351c008d2b61145ad455991f490827994de71c77a61d9e3c0a5835ed32`. [Verificación](evidencias/0.1.35/entrega_verificada.json).

## 3 de diciembre de 2026 · Revisión del vídeo 0.1.34

Revisado nuevo «Armas.mp4»,16,91s. Textura/volumen de Guadaña estables y golpes visibles con retorno a reposo; el mango todavía conserva inclinación hacia el centro en FP. No se declara aceptación del usuario ni se cierra el ajuste. [Observaciones y evidencia](docs/feedback/revision_armas_0_1_34.md). Estado **Por validar**; código/paquete/servidor sin cambios.

## 3 de diciembre de 2026 · Guadaña FP 0.1.34

«Armas.mp4» actualizado52,77s: usuario acepta Lanza y Guadaña TP en el alcance visual mostrado [ind]. Guadaña FP sigue pendiente. [Revisión](docs/feedback/revision_armas_0_1_33.md). No se infiere dispositivo ni validación de otros casos.

Cambio exclusivo de giro FP; perspectiva del preset considerada después de que la vista ortográfica anterior no representase su inclinación aparente en cliente. Fuente BlockbenchR7, exports/hash y bounds comprobados.491pruebas pasan, incluida regresión de proyección y comparación TP; contraste con paquete confirma todo lo demás idéntico salvo versiones. Sin nueva sonda de forja al no cambiar BP funcional.

**Estado exacto: visual FP Por validar; aceptación visual Lanza/TP registrada; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.34/README.md). Único recorrido solicitado: FP quieto/caminar/golpe,20–30s, sin repetir forja.

Instalada el03/12 a las14:13: **151archivos idénticos** entre compilado/paquete/aislado/servidor y **976archivos protegidos intactos**. Venue0.1.34 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_141312_8082627`. SHA `4bfae9560f32fedcb4d44a7f07660865fda4ffe55fb0e5f3600610cf66ccb53e`. [Verificación](evidencias/0.1.34/entrega_verificada.json).

## 3 de diciembre de 2026 · Poses y Lanza 0.1.33

Nuevo «Armas.mp4» de12,75s: usuario acepta textura/grosor Guadaña [ind]; Falla orientación FP/TP y apariencia Lanza con laterales huecos. La inferencia previa sobre grosor automático no acreditaba el render real. [Revisión](docs/feedback/revision_armas_0_1_32.md).

Un ayudante analiza y propone conversión en /tmp; coordinador modifica/exporta modelos con MCP, revisa vistas con jugador de referencia y conserva arte/mecánicas. Guadaña cambia solo poses. Lanza pasa a190prismas opacos de espesor1, UV del PNG intacto sobre máscara>140; cantos con colores de fuente. Semitransparencias inferiores al umbral no forman geometría; no se repinta el PNG ni se duplican ataques/animaciones nativas.

491pruebas y validaciones de Blockbench pasan;57JSON/151archivos. BP funcional idéntico a0.1.32, sin repetir sonda de forja ni atribuir resultados históricos al nuevo RP. **Estado exacto: visual Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.33/README.md). Prueba única breve con armas existentes.

Instalada el03/12 a las14:05: **151archivos idénticos** entre compilado/paquete/aislado/servidor, **960archivos protegidos intactos**. Venue0.1.33 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_140536_627195635`. SHA `86529b7168a342d22108b95881751b1155ecc4c8120afec3b1fd85975f44f412`. [Verificación](evidencias/0.1.33/entrega_verificada.json).

## 3 de diciembre de 2026 · Agarre y profundidad 0.1.32

Revisado «Armas.mp4» actualizado (74,15s): mejora de orientación de Guadaña aceptada por el usuario [ind]; Falla agarre separado y espesor visual. Dispositivo de esta muestra por confirmar. [Revisión](docs/feedback/revision_armas_0_1_31.md).

Un ayudante audita binding/grosor solo lectura; coordinador edita/exporta el modelo con MCP Blockbench, prepara estudio con brazo oficial e integra. Mango corregido por traslación completa; grosor1 en ambas armas. Texturas, animaciones y mecánicas intactas, comprobadas contra paquete0.1.31. No se añaden interruptores.

490 pruebas pasan;57JSON/151archivos. Gates de estructura/animación sin errores; validación visual en Minecraft pendiente. No se repite la sonda de forja porque no cambió el BP funcional; no se atribuyen resultados históricos al render nuevo. **Estado exacto: visual Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.32/README.md). Un recorrido breve con armas existentes, sin nueva forja.

Instalada el03/12 a las13:48: **151archivos idénticos** en compilado/paquete/aislado/servidor y **948archivos protegidos intactos**. Venue0.1.32 y Sports1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_134846_328590113`. [Verificación](evidencias/0.1.32/entrega_verificada.json).

## 3 de diciembre de 2026 · Corrección 0.1.31

Usuario rechaza la textura de Lanza y Guadaña de0.1.30 en «Armas.mp4», pide reutilizar imagen de previews tal cual y autoriza Blockbench. Revisión confirma Guadaña invertida en primera persona, completa en tercera. La comprobación matemática deR3 omitía ejes del codec/preset y no acreditaba el render. [Informe](docs/feedback/revision_armas_0_1_30.md).

Lanza: PNG aprobado copiado byte a byte al icono, mismos píxeles reflejados para entidad; no imagegen, reducción ni máscara. Guadaña: proyecto Blockbench con tres huesos, 179 cubos y poses FP/TP separadas. Se reproduce el antes en estudio y se corrige FP; misma TP y swing heredado. Caja visible revisada para ambas poses. Un ayudante investiga vídeo/codec solo lectura; coordinador importa/exporta/renderiza, integra y comprueba.

490 pruebas pasan y sonda de forja/reinicio sobre el mismo BP. 57JSON/151archivos; mecánicas y animaciones de Lanza sin cambios. **Estado exacto: visual Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.31/README.md). Prueba breve con armas existentes, sin volver a forjar ni repetir lote completo.

Entrega instalada automáticamente a las13:32: **151archivos idénticos** entre compilado/paquete/aislado/servidor; **935archivos protegidos intactos**. Venue0.1.31 + Sports1.10.50 cargan sin errores nuevos y TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_133250_482719070`. [Verificación](evidencias/0.1.31/entrega_verificada.json).

## 3 de diciembre de 2026 · Ajuste visual 0.1.30

Usuario acepta el funcionamiento mostrado en «test.mp4» y casi toda la presentación de Lanza; solicita textura más cercana a R1, Guadaña más larga y hoja en sentido correcto. Se revisan fotogramas y secuencias de ambas perspectivas. Resultado previo: Pasa [ind] para funciones observadas/movimiento de Lanza; Falla estética en textura y Guadaña. No se infieren dispositivo, cooldowns completos, PvP regional o custodia de inventario. [Revisión](docs/feedback/revision_armas_0_1_29.md).

Lanza R3 editada con imagegen desde R2+referencia aprobada, PNG32 coherentes. Guadaña conserva PNG y se exporta a geometría propia ligada a mano, con escala1.45 sobre base propuesta y curva descendente; hereda swing vanilla. Un ayudante revisa/ancla Guadaña; coordinador revisa vídeo, textura, integración y entrega. No se toca player.entity ni mecánicas.

490 pruebas pasan; 56JSON/150archivos. Sonda nativa de forja/reinicio limpio pasa; comparación de paquete confirma scripts de mecánicas y definiciones de ítems sin cambios. **Estado exacto: ajuste visual Por validar; A2 En desarrollo; ningún hito Hecho.** [Evidencia](evidencias/0.1.30/README.md). Única prueba solicitada: reposo/golpe/activa breve con armas existentes en primera y tercera persona; no repetir todo el lote.

Entrega instalada automáticamente a las13:13. **150archivos coinciden** en compilado, paquete, aislado y servidor; **916archivos protegidos intactos**. Carga junto a Sports1.10.50 sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_131350_904898566`. [Registro](evidencias/0.1.30/entrega_verificada.json).

## 3 de diciembre de 2026 · Corrección 0.1.29

Revisados fotogramas de «Primeras impresiones» y «Repeticion». Conversión simple de ambas muestras visible: Pasa [ind] en ese alcance. Agarre, ataques a objetivos de la prueba y repetición de muestras: Falla por vídeo/reporte; [causas y correcciones](docs/feedback/revision_armas_0_1_28.md). Dispositivo no confirmado para estas grabaciones.

Usuario elimina las restricciones propias de objetivos: se retira whitelist y cancelación de ataques por arma. Animales, mascotas y jugadores siguen reglas generales vanilla/servidor. Lanza usa icono16/entidad32 R2 y animación nativa; Guadaña conserva textura y usa agarre/swing de herramienta. «Repetir muestras» archiva recibo previo y exige confirmación vigente; parcial/conflicto no se repone automáticamente. Dos ayudantes: recursos y forja; coordinación de combate, integración, pruebas y entrega.

490 pruebas pasan, 54 JSON/148 archivos; sonda BDS aislada de encantamientos, conservación y reinicio limpio pasa. [Evidencia](evidencias/0.1.29/README.md). **Estado exacto:** correcciones Por validar; A2 En desarrollo, equipo personal cerrado a forja por corte abrupto pendiente. No valida Hito 0A/región PvP, no cambia gamerules y no declara Hecho.

Entrega instalada automáticamente a las 12:55: 148 archivos iguales entre compilado/paquete/aislado/servidor, 889 archivos protegidos intactos. Venue 0.1.29 + Sports 1.10.50 cargan sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_125506_355111711`. [Comprobación](evidencias/0.1.29/entrega_verificada.json).

## 3 de diciembre de 2026 · Primera pareja 0.1.28 instalada

Usuario aprueba R1 y ordena iniciar plan; pide animaciones sencillas y llamativas, estilo vanilla. Dos ayudantes: forja/recuperación y recursos; coordinador combate/menús/sondas. Lanza nativa, Guadaña con barrido breve, PNG32, pulso/Corte, recargas persistentes y filtro común integrados. [Alcance real](docs/disenos/implementacion_primera_pareja_0_1_28.md). Arco/Dagas siguen fuera de la entrega.

479 pruebas automáticas pasan; BDS1.26.62.1 confirma candidatos/encantamientos compatibles, desgaste/nombre y conversión mediante Container. Reinicio limpio conserva ambas armas; parcial consume material antes de base y se recupera como conflict sin tocar inventario. Primer intento falló por fire_resistant abreviado, corregido y repetido; evidencia conservada.

**Estado exacto:** primera pareja/arte/controles **Por validar en cliente**. A2 **En desarrollo**: cierre abrupto con inventario personal pendiente; Herrero restringido a muestras de laboratorio, sin consumir objetos personales. No se declara atomicidad ni producción PvP/Hito0A. [Guion único del lote](docs/pruebas/PRUEBA_ARMAS_A.md); todos los resultados humanos No probado. [Evidencia](evidencias/0.1.28/README.md). Sin hito Hecho.

Cierre de entrega: paquete inmutable0.1.28 SHA `f2e1a198f82849c3f057eea440b3036907fa14d7092bf9040485ad4b50f75f16`. **151 archivos idénticos** entre compilado/paquete/aislado/instalación compartida; **884 archivos previos protegidos intactos**. Carga conjunta con Sports1.10.50, sin errores nuevos de carga, puertoTCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_122655_772386236`; [registro](evidencias/0.1.28/entrega_verificada.json). El actualizador hizo el reinicio autorizado. No se cambian dificultad, gamerules ni permisos; no se inicia meteorito ni Herrero automáticamente. Cliente pendiente.

## 3 de diciembre de 2026 · Propuesta visual de las cuatro armas R1

Usuario pide preparar texturas antes de añadir las armas al juego y aporta `Lanza y guadaña.png` y `Arco y dagas.png`. Se inspeccionan ambas referencias y se crean cuatro PNG con image_gen integrado: Lanza/Arco turquesas, Guadaña/Dagas violetas, metal oscuro y detalle pixelado. [R1 y alcance](previews/armas/revision_01/README.md) · [visor](previews/armas/revision_01/index.html). Prompts, referencias y hashes guardados; transparencia RGBA comprobada en las cuatro fuentes.

**Estado: propuesta visual Por validar.** Son fuentes ampliadas, no exportaciones finales 16/32 ni atlas/modelos listos para Bedrock. Pendientes aprobación, cuadrícula final y estados de uso/modelado. Primera entrega funcional sigue siendo base común + Lanza/Guadaña; producir el arte de Arco/Dagas no adelanta su implementación. A5 En desarrollo solo en su parte artística; resto de implementación sin iniciar. Sin cambios en código del addon, BP/RP, paquete, servidor o Sports. No hay pruebas de juego ni un hito Hecho.

## 3 de diciembre de 2026 · Plan de armas preparado antes de programar

El usuario aprueba base común/forja segura y primera pareja Lanza Astral + Guadaña del Vacío; después indica completar primero toda la documentación. Se consolidan sus controles, costes, alcance, efectos y recargas para las cuatro armas en [la especificación](armas_de_luz_y_oscuridad.md). Arco/Dagas quedan para un lote posterior, armaduras fuera del alcance.

[Plan técnico](docs/disenos/diseno_base_combate_forja.md): contratos, reutilización de core, hitos A0–A7 con esfuerzo, MVP, recuperación, límites de inventario/API, filtro común y dependencia de Hito 0A. [Guion único futuro](docs/pruebas/PRUEBA_ARMAS_A.md): orden, participantes, textos propuestos y casillas **No probado**. Los parámetros sin decisión se concentran en Ítems ambiguos; las recomendaciones no se convierten en aprobaciones.

**Estado exacto:** A0 documental **Por validar**, A1–A7 **Por hacer**. Un ayudante revisó solo lectura y se incorporaron sus dos observaciones: negativa de forja incompatible sin cobro y escudo como sonda técnica separada. Se detuvo la delegación inicial de implementación antes de que ejecutara herramientas o escribiera archivos. No hay armas implementadas ni ninguna validación de combate/forja por este tramo; no se declara Hecho.

Actualizados navegación, plan, historial, índice de funcionalidades y precedencia del documento de progresión. **Sin programación, compilación, pruebas de motor, generación de arte ni despliegue.** Se mantiene 0.1.27; sus 442 pruebas históricas no son pruebas de armas. Sports, paquetes inmutables y REFERENCIA_PROYECTO.md no se editan. La revisión documental y de enlaces no sustituye la futura prueba del jugador. Verificación final: 465 enlaces locales revisados en 14 documentos; destinos existentes. Comparación SHA-256 de 1.456 archivos previamente registrados: única modificación en `models_src/README.md`, índice documental autorizado; los otros 1.455 permanecen idénticos y no aparecen archivos nuevos en esas rutas protegidas.

## 3 de diciembre de 2026 · Reconexión con materiales confirmada

Reporte directo del usuario: «Entre y sali del server con los objetos y los mantuve». **Pasa [ind]** para conservación de los objetos al salir y volver a entrar. Se actualiza el caso 3 del [guion de lingotes](PRUEBA_LINGOTES_0_1_27.md); la comprobación pendiente queda cubierta. Fuente: confirmación textual posterior, no el vídeo. No se infieren cantidades exactas, dispositivo ni validación de muerte/PvP. Casos del guion aceptados; no se declara Hecho de oficio. Sólo documentación, sin cambios de código, versión, paquetes ni servidor.

## 3 de diciembre de 2026 · Resultado humano de lingotes 0.1.27

El usuario aporta `Testing new ore.mp4` y confirma «para mi todo funciona correctamente». Revisión por fotogramas: **Pasa [ind]** para ambas recetas, refinado en alto horno, iconos/nombres y negativa breve en horno normal. El crafteo se realiza en Creativo con materiales suministrados. También se ven formación acuática y minado de fragmentos en las escenas mostradas, sin convertirlo en validación universal del terreno.

**No probado en el vídeo:** salir/volver con inventario personal, ahumador con jugador y móvil. Los ensayos nativos anteriores permanecen como evidencia técnica separada. No se detecta fallo nuevo de materiales en los fotogramas revisados; audio no evaluado. [Informe](docs/feedback/revision_lingotes_0_1_27.md) · [Resultados en guion](PRUEBA_LINGOTES_0_1_27.md). No se declara Hecho, no se amplía a Hito 0A/PvP. Sólo documentación; 0.1.27 y servidor sin cambios.

## 3 de diciembre de 2026 · 0.1.27 integrada e instalada

Usuario aprueba ambos refinados R4 y ordena añadirlos al juego. Se integran con brutos R1: cuatro ítems, cuatro recetas, atlas y tres idiomas, sin interruptores nuevos. Generador y verificador conservan los PNG aprobados por hash. Arte canónico en `models_src/items/astral/`.

442 pruebas automáticas pasan. BDS aislado: ambas ramas refinan 2→2 en alto horno consumiendo combustible; horno y ahumador no cocinan ni consumen (cuatro negativos). Cuatro IDs/cantidades persisten en cofre tras reinicio. Crafteo humano, texturas en cliente e inventario personal **No probado** en este tramo; estado **Por validar**, ningún hito Hecho.

Publicada entrega inmutable 0.1.27, SHA `0d8c0ac5d4cf29d78d9aebad8146b0c8280601a9770c45573b85142ab93f3821`. 129 archivos idénticos entre compilado, paquete y ambos servidores. Carga compartida junto con Sports, puerto 19132 y ajustes conservados. Respaldo `20261203_013647_343725975`; 352 archivos previos protegidos intactos. [Evidencia](evidencias/0.1.27/README.md) · [Guion único](PRUEBA_LINGOTES_0_1_27.md). No se suministraron objetos ni se alteró el inventario de jugadores.

## 3 de diciembre de 2026 · Retoque astral de refinados (R4)

El usuario aprueba la base R3 y solicita un retoque astral leve. [Comparación R4](previews/progresion_astral/revision_04/comparacion_astral_r4.png): vetas reforzadas e inclusiones más luminosas, manteniendo máscara visible 16×16 idéntica a R3. Brutos sin cambios. Inspección de vista previa realizada; aspecto final pendiente de revisión del usuario, sin validación en juego. No se integra ni despliega; paquete 0.1.26 intacto.

## 3 de diciembre de 2026 · Refinados con silueta vanilla (R3)

El usuario prefiere R1 a R2 y solicita calcar el lingote vanilla y retexturizarlo. [R3 preparada](previews/progresion_astral/revision_03/README.md): dos PNG 16×16 con máscara visible idéntica a iron_ingot vanilla, comprobada píxel a píxel con umbral alfa ≥128. Brutos aprobados sin cambios. Propuesta visual Por validar; pendiente de revisión antes de integrar. Paquete 0.1.26 y servidor sin cambios.

## 3 de diciembre de2026 · Brutos aceptados, revisión de lingotes refinados

El usuario acepta las materias brutas de la vista `comparacion_visible.png` («me encantan los lingotes en bruto»). Se conservan exactamente ambos PNG16 R1; aprobación de diseño, no validación dentro del juego. Pide mejorar los lingotes refinados: se prepara R2 con barra más sólida, cara superior legible y cantos definidos, conservando temática cian/púrpura. Recetas, paquete0.1.26 y servidor no cambian en este tramo. R2 preparada: dos refinados16×16 con metal más legible y frente más grueso; brutos idénticos por hash. [Comparación](previews/progresion_astral/revision_02/comparacion_refinados_r2.png) y [trazabilidad](previews/progresion_astral/revision_02/README.md). Apariencia pendiente de revisión;177archivos previos del pipeline/compilados/paquetes conservados.

## 3 de diciembre de2026 · Reparto de lingotes aprobado y referencia Minerales

Usuario aprueba preparar los cuatro materiales y sus recetas. Aporta `referencias/Minerales.png`: pide inspiración, no copia; brutos con enfoque de minerales brutos vanilla y refinados reconocibles como lingotes vanilla con temática astral. Dos Codex trabajan en fuentes de recetas y propuesta visual. [Diseño acotado](docs/disenos/diseno_lingotes_astrales.md). Integración y revisión en juego pendientes; se mantiene0.1.26 instalada mientras se presenta el arte.

Cierre de preparación: catálogo declarativo de4objetos/4recetas y6pruebas focales pasan; cuatro PNG16×16 y [lámina R1](previews/progresion_astral/revision_01/comparativa_final_png16.png) preparados con imagegen y exportación técnica sin repintado.177archivos previos de generador/compilados/paquetes conservados. Apariencia Por validar; la revisión visual acordada precede a la integración. No hubo entrega ni reinicio de servidor en este tramo.

## 3 de diciembre de2026 · Confirmación del usuario y nuevo alcance de lingotes

El usuario informa «ya funciona correctamente» y aporta `evidencias/resultados.mp4`: **Pasa según su reporte** para la corrección probada de0.1.26. En este tramo no se ha analizado el vídeo ni se infieren dispositivo, participantes, otros escenarios o validación de inventario. No se declara un hito Hecho.

Nuevo alcance expreso: preparar la división de tareas para implementar ambas ramas hasta el lingote cocinado. Herrero, armas y armaduras quedan fuera. Esta instrucción actualiza la restricción temporal del§4.1 de `progresi_n_del_mineral_astral_luz_y_oscuridad.md`: los lingotes ya no dependen de implementar el Herrero. Se conserva el documento original; sólo se presenta el reparto antes de iniciar implementación. Máximo dos subagentes.

## 3 de diciembre de2026 · Agua, plantas marinas y bloqueo del registro

**0.1.26 instalada, Por validar en cliente.** Vídeo «errores»: rechazo de seagrass y bloqueo durante formación. Recuperado meteor_125 conservando respaldo y diario; servidor informa «Sin evento activo» a00:36:06. Regresión reproduce y corrige `Error: phase`; se registra agua secundaria nativa y se admite inundación posterior de celdas despejadas. Primer ciclo aislado detecta cambio de edad de kelp al cortar la punta; se corrige antes de publicar. [Evidencia y límites](docs/feedback/correcciones_agua_y_registro_0_1_26.md). No se marca validado en cliente.

Cierre a00:48:56:436pruebas y4casos nativos pasan;117archivos idénticos en compilado/paquete/aislado/servidor;365archivos instalados de Sports y entregas anteriores intactos. Preferencias y parcela78,63,777 conservadas, «Sin evento activo», puerto19132 abierto. Respaldo `integracion_servidor/respaldos/20261203_004848_421702843`. [Paridad final](evidencias/0.1.26/entrega_verificada.json).

## 3 de diciembre de2026 · Comprobacion y0.1.25

Usuario: resto de apariencia de la muestra **Pasa [ind]**, por el momento; pide eliminar repetición de nube y ampliar estela. Se retiran refuerzo/cierre tardíos, manteniendo cobertura antes del primer bloque. Humo/chispas más grandes con conteo, vida e intervalos intactos.428pruebas pasan. [Alcance y vídeo](docs/disenos/estela_y_humo_0_1_25.md). Corrección visual Por validar; sin hito Hecho.

Aclaración del usuario sobre agua: diagnóstico real confirma rechazo de `minecraft:seagrass` durante survey por agua interna no registrada. No hubo escrituras. Se registra como fallo de admisión de vegetación y queda Por hacer; distinto de la comparación de recuperación bajo agua del ensayo anterior. No corregido en este lote de presentación.

Cierre: instalada03/12 a00:11, servidor activo en19132.116archivos exactos entre compilado/paquete/instalación, Sports365archivos y898protegidos intactos. Preferencias y parcela179,49,638 conservadas; sin evento activo. Respaldo `venue/integracion_servidor/respaldos/20261203_001106_896676354`. [Paridad](evidencias/0.1.25/entrega_verificada.json). Percepción de los efectos Por validar.

## 2 de diciembre de2026 · «Vista texturas» y0.1.24

Caída/aterrizaje de la muestra0.1.23: **Pasa [ind]**, confirmado por el usuario. Apariencia general y llegada tardía del humo: **Falla** respecto de la intención solicitada. Prefiere explícitamente roca0.1.21 y brillo sólo en grietas. [Vídeo y alcance](docs/feedback/revision_feedback_0_1_23.md).

Aplicado R11: roca/cian/alfa originales exactos, tres colores magenta más luminosos, sombreado normal y emisión0. Fragmento y24núcleos intactos. El humo se prepara antes de colocar el cuerpo, con un refuerzo condicionado a progreso y máximo cuatro ráfagas contando contacto/cierre. Sin nueva opción ni cambios de trayectoria.427pruebas pasan; percepción de las correcciones **Por validar**. [Evidencia](evidencias/0.1.24/README.md). No se cierra Hito0A. El ensayo de recuperación acuática falla en comparación de volumen; se reproduce con0.1.23 y se registra como incidencia previa pendiente, sin ocultarla ni extender el alcance visual. [Detalle](docs/feedback/incidencia_recuperacion_agua_0_1_23.md).

Instalada el3de diciembre a las00:00.116archivos idénticos entre compilado, paquete e instalación; Sports365archivos instalados intactos y898protegidos conservados. Preferencias y parcela121,94,361 intactas; sin evento activo. Servidor escucha en19132. Respaldo `venue/integracion_servidor/respaldos/20261203_000015_844554163`. [Paridad final](evidencias/0.1.24/entrega_verificada.json). Apariencia y cobertura en cliente Por validar.

## 2 de diciembre de2026 · presentación0.1.23

**Por validar en cliente.** Solicitud expresa: más partículas al aterrizar, textura iluminada sin emisión de bloque y caída inclinada. Se conservan PNG/forma/24núcleos; material de bloques con menor sombreado y luz0. Nueva trayectoria lateral hasta40bloques, reserva48 y diario6; eventos anteriores conservan ruta y planes. Sin nuevos controles. [Alcance](docs/disenos/presentacion_oblicua_0_1_23.md).

423pruebas pasan. Primer intento BDS detecta guardia32antigua; se detiene con rechazo sin impacto, se corrige y se repite en evidencia separada. [Resultados finales](evidencias/0.1.23/README.md). No se atribuye validación visual ni hito Hecho; Hito0A pendiente.

Cierre0.1.23:423pruebas y cuatro casos BDS pasan. Instalada a las23:37;116archivos idénticos entre compilado, paquete, aislado e instalación. Sports365archivos instalados y898protegidos intactos. Preferencias y parcela67,94,420 conservadas, sin evento activo. Respaldo `venue/integracion_servidor/respaldos/20261202_233714_137060475`. [Paridad final](evidencias/0.1.23/entrega_verificada.json). Apariencia en cliente pendiente.

## 2 de diciembre de 2026 · «Diseño», aceptación y aclarado R10

**Pasa [ind] para el funcionamiento mostrado**, por confirmación del usuario; el vídeo muestra inspección nocturna y extracción. [Revisión y límites](docs/feedback/revision_feedback_0_1_21.md). Solicita únicamente más brillo:0.1.22 sustituye la paleta de roca/núcleo y atlas, conserva cada texel, alfa, UV y fragmento. Mismos24núcleos y mecánicas; no cambia luz emitida ni añade controles.

419pruebas pasan; siete archivos cambiados y108idénticos respecto de0.1.21. Máscaras minerales conservadas,40texeles lilas en cadauno de ocho recortes, corteza sin vetas falsas. [Evidencia](evidencias/0.1.22/README.md). Estado: **Por validar en cliente** el brillo nuevo. No se repite matriz de terrenos; no se cierra Hito0A ni ningún hito Hecho.

Cierre0.1.22: instalada a las23:18, carga efectiva confirmada y115archivos iguales entre compilado, paquete e instalación. Sports365archivos instalados intactos y898protegidos sin cambios. Ajustes y parcela116,139,479 conservados; sin evento activo. Respaldo `venue/integracion_servidor/respaldos/20261202_231841_848865044`. [Paridad](evidencias/0.1.22/entrega_verificada.json).

## 2 de diciembre de 2026 · integración de materiales R9, 0.1.21

**Por validar en cliente.** Aprobación expresa: «Me parecen buenas puedes añadirlas para verlas en el juego». Se integran corteza/núcleo16, atlas512 con motivo de escala Minecraft y Fragmento astral16 estrecho y transparente. Misma forma y24núcleos; sin cambios mecánicos ni controles nuevos. La lámina anterior era conceptual; [PNG finales y renders](previews/meteorito/revision_09/README.md) reproducen el material exportado.

Pasan419 pruebas y auditoría: ocho archivos de paquete cambian (cinco PNG, dos manifiestos y Version.js),107 idénticos. Guard de mineral 37–55 conservado:40 texeles lilas en cada uno de los ocho recortes; cero en corteza. Alfa/UV/335 índices y24 núcleos intactos. [Evidencia y carga](evidencias/0.1.21/README.md). Aspecto en cliente,mano/inventario y móvil **No probado**; Hito 0A en espera. El ciclo aceptado0.1.20 no se solicita de nuevo.

Cierre de entrega0.1.21: carga aislada Pasa, sin impactos ni clientes. Publicada e instalada a las22:55;115archivos exactos entre compilado, paquete y servidor,365archivos Sports instalados y898protegidos intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_225532_407566591`. Preferencias y parcela conservadas; sin evento activo. [Paridad final](evidencias/0.1.21/entrega_verificada.json).

## 2 de diciembre de 2026 · propuesta estética R9, sin integración

**En desarrollo, solo estudio visual.** El usuario prioriza textura de meteorito con lectura vanilla y Fragmento astral con silueta inspirada en eco; exige vista previa. Se inspeccionan atlas512×512 y recortes16×16 por cara, además del ítem16×16. Se genera [lámina conceptual](previews/meteorito/revision_09/README.md) con imagegen: corteza pétrea, núcleo legible y fragmento alargado. No es export final16×16 ni render de Bedrock. Aprobación pendiente; no se cambia versión ni paquete, no se añaden mecánicas. 115archivos compilados0.1.20 intactos. Hito0A en espera por prioridad estética del usuario.

## 2 de diciembre de 2026 · prueba humana 0.1.20 aceptada

**Pasa [ind] para el ciclo mostrado**, por confirmación del usuario «ahí se pica y se ve todo correctamente». `prueba.mp4`: meteor_114 cancelado durante survey; caída fija meteor_115,237destinos. Presentación y cámara aceptadas; sello reducido abre, cambia a supervivencia y extrae mineral con netherite. A103s conserva3fragmentos tras limpieza manual de3,802s. [Vídeo, capturas y límites](docs/feedback/revision_feedback_0_1_20.md).

La limpieza ocurre antes del cierre automático; no prueba muerte/respawn, custodia regional, multijugador ni móvil. Se acepta este ciclo visual y queda como siguiente prioridad Hito0A, a la espera de instrucciones. Sin hito Hecho. Solo documentación y evidencia; sin cambio de código, versión, paquete, ajustes ni servidor.

## 2 de diciembre de 2026 · polvo centrado y flash compacto, 0.1.20

**Por validar: publicada e instalada.** El usuario autoriza los tres puntos recomendados: conservar forma, mejorar polvo/fogonazo sin más espera de cámara y preparar una prueba completa. Polvo centrado en origen visual asentado+4,5, cáscara exterior radio 6, mismas80 partículas/0,85 s/dos emisiones; flash menor con misma textura. No se suma anclaje de luz ni nivel del agua. Modelo, 24 núcleos, cámara 4+2, audio, terreno, diarios y Sports conservados.

Pasan419 pruebas y una sonda BDS focal de pared; no se repite matriz de terreno idéntico. 115 archivos compilado/paquete/aislado/restaurado/instalado coinciden. [Evidencia](evidencias/0.1.20/README.md). Aspecto y extracción con Player pendientes. Una prueba con reducido ON: pendiente, apertura, núcleo y limpieza; usuario decide cierre visual antes de Hito 0A. Sin nuevo interruptor ni hito Hecho.

## 2 de diciembre de 2026 · «caida feedback», 0.1.19

**Por validar; revisión sin nueva entrega.** `meteor_113`,258destinos, parcela81,131,468. El agente observa mejor apoyo en la ladera mostrada y retorno de cámara; relevo aún visible hacia51,6s y planos lilas grandes en el contacto. Limpieza termina en3,552s, sin cuerpo residual visible en la toma final; roca suspendida solo durante retirada. Minado **No probado**: intentos bloqueados por sello activo, reducidoOFF. No se atribuye aprobación al usuario ni se cierra visual/Hito0A. [Revisión y capturas](docs/feedback/revision_feedback_0_1_19.md). Sin cambios de código, paquetes, configuración ni Sports.

## 2 de diciembre de 2026 · corrección de asentamiento y relevo aprobada

**Por validar: 0.1.19 publicada e instalada.** El usuario aprueba ajustar ubicación/recorte para evitar repisas, conservar 24 núcleos sin pilares y sincronizar polvo breve con contacto/relevo. Pide una sola prueba completa de caída en pendiente, minado y limpieza antes del cierre visual y de continuar Hito 0A. [Alcance](docs/disenos/correcciones_asentamiento_0_1_19.md). Ninguna validación ni hito Hecho atribuidos por esta aprobación.

Cierre técnico: 418 pruebas automáticas, 8 escenarios BDS y una sonda pasan. 115 archivos exactos entre compilado, paquete, aislado e instalación; Sports y paquetes anteriores intactos. SHA-256 `08fde480aa607350b1b2a6af04f1543f687cdce665c907a62c888231638f3aaf`. Respaldo `venue/integracion_servidor/respaldos/20261202_215213_137426367`. [Evidencia y límites](evidencias/0.1.19/README.md). Una prueba humana completa pendiente; no se habilita PvP ni se cierra Hito 0A automáticamente.

Rendimiento: pico nominal de 1.253 ms conservado, sin causa determinada; repetición acotada máximo 25 ms. Preparación de ladera +1,923 s frente a 0.1.18. No se afirma mejora general de velocidad. Actualización automática única a las 21:52; sin evento activo y preferencias conservadas.

## 2 de diciembre de 2026 · feedback «Nuevo sistema», 0.1.18

**Por validar; revisión sin nueva entrega.** `meteor_112`, 502 destinos: descenso y retorno observables; corteza y mineral legibles en la inspección. El agente identifica relevo visible y masa en voladizo sobre pared inclinada, pese a cumplir el apoyo mínimo del planificador. No se declara flotación total ni aceptación humana de R8. Preparación 14,579 s, caída 5,201 s y construcción→relevo 1,881 s según el registro. El vídeo no incluye limpieza. [Informe y capturas](docs/feedback/revision_feedback_0_1_18.md). Un ayudante coteja logs; sin cambios de código, paquetes, servidor ni Sports. Ningún hito Hecho.

## 2 de diciembre de 2026 · aceptación nocturna e integración de fractura

**Por validar: 0.1.18 publicada e instalada; paquete 0.1.17 conservado.** El usuario acepta el aspecto nocturno y la limpieza observados en `feedback nocturno.mp4` y pide continuar con la fractura, especialmente el segundo impacto. Se cierra la condición del negro para ese caso; no es validación universal de clientes ni FPS. Continúa la dirección R8 aprobada: cuerpo ancho, fragmentos bajos, 24 núcleos y texturas conservadas. La propuesta ya permite omitir/reubicar una pieza sin apoyo, incluida una pendiente extrema.

[Alcance de integración](docs/disenos/integracion_fractura_0_1_18.md). La entrega final pasa 410 pruebas. Se detectó/corrigió un destino seco en 26 celdas de lecho sumergido; conserva piedra para rollback y medio observado al limpiar. Primeros dos ensayos nativos pasan, pero muestran preparación más lenta; se optimiza el análisis de salidas, margen de 8 ms y guardado separado. Matriz final completa: ocho escenarios y una sonda pasan, con comparación de volumen/material/apoyo antes de limpiar. 113 archivos cotejados; Sports y paquetes anteriores intactos. [Intentos y evidencia](evidencias/0.1.18/README.md). Dos ayudantes: planificador incremental y revisión del vídeo/auditoría; coordinación conecta adaptador, conserva diarios y prepara entrega. Sin hito Hecho.

Paquete SHA-256 `f3ec0307d1e933fc8177e401e9f35aa723e55739d21564eadb06b014e18b976f`, respaldo `venue/integracion_servidor/respaldos/20261202_203200_198433807`. [Entrega](evidencias/0.1.18/entrega_verificada.json). Fuente/compilado/paquete sincronizados; forma nueva No probado en cliente.

La preparación final sigue entre 1,5 y 3,9 s por encima de 0.1.17 en los ensayos comparables de ladera/bosque/agua/lava. El cálculo cooperativo no implica un máximo duro de 8 ms por tick: la finalización observada tarda 34 ms. Una sola actualización automática a las 20:32; mismo estado y preferencias, sin evento activo y sin iniciar caída compartida. Revisión breve R8 pendiente.

## 2 de diciembre de 2026 · corrección 0.1.17 y feedback actualizado

**Por validar: 0.1.17 publicada e instalada a las 19:47.** «Feedback update» y el nocturno sustituido reproducen destellos negros de aproximadamente 50/83 ms de día y 67 ms de noche. Cámara devuelta en las tres escenas; el retorno anticipado de la segunda coincide con daño. Se conserva procedencia separada del nocturno antiguo. [Revisión y límites](docs/feedback/revision_feedback_0_1_16.md).

Se eleva el origen físico diez bloques con compensación de la raíz y sin cambiar la trayectoria visible, cámara, partículas, corredor o geometría. El material translúcido queda limitado a estados 1–9; al ocultar con 10 conserva material normal. Caché solo durante preparación síncrona de grupos, descartada antes de escribir y confirmar; mismo presupuesto, guardias, esquema 5 y recuperación. [Diseño de corrección](docs/disenos/correccion_silueta_0_1_17.md).

Pasan build y **384 pruebas automáticas, siete escenarios BDS y cinco sondas**. Planes completos idénticos a 0.1.16; raíz fuera de roca propia en día/noche/techo/agua/lava, pose corporal conservada. En agua/lava la raíz sigue sumergida y API informa luz 0; no se interpreta como imagen del renderer.945 aciertos de caché y309 confirmaciones frescas observadas.49 grupos comparables: mediana 30→23ms y máximo 44→37ms; duración total sin mejora uniforme. [Evidencia y límites](evidencias/0.1.17/README.md).

SHA-256 `3dfbcdc0a85442544dd2b7e74d83b93ae168ede70a39aefcbda5559b192f15ed`;109 archivos/36 JSON idénticos entre compilado, paquete, aislado e instalación.17 paquetes anteriores,898 archivos protegidos y365 archivos instalados de Sports intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_194715_554836561`; meteor_107 conserva open tras reinicio. Aislado detenido y scripts restaurados; no se inicia impacto compartido. [Entrega](evidencias/0.1.17/entrega_verificada.json). Se preserva el intento local con etiqueta anterior, corregido antes de publicar. Segundo reinicio a las 19:49 por actualizar el README vigilado de paquetes, con la misma entrega; documentado el comportamiento real del supervisor sin modificarlo.

Máximo dos ayudantes: uno cerró la auditoría técnica; el otro preparó un [prototipo de adaptación R8](models_src/meteorito/revisiones/revision_08/integracion/README.md), solicitado durante el tramo. Pasan 29 comprobaciones puras separadas de la suite del addon. Conserva tres fragmentos en seis escenas sintéticas; el acantilado de 12 bloques solo admite uno. Ese límite, extensiones basales, render y reparto del cálculo por tick quedan pendientes; no se atribuye aprobación visual ni rendimiento BDS al prototipo. Percepción del negro **No probado**; R8 sigue fuera hasta cerrar esa condición. Índices, historial, funciones y guion único actualizados. Ningún hito Hecho.

## 2 de diciembre de 2026 · entrega técnica 0.1.16 y estudio R8

**Por validar: 0.1.16 publicada e instalada a las 19:13.** Despeje por grupos de hasta 64 posiciones mediante `fillBlocks`; máximo una llamada por evento/tick y guardias dentro de 640 unidades lógicas. Intención completa, recibo por coordenada y confirmación; esquema 5 con lectores de 1–4. No se convierten planes antiguos ni se añaden interruptores. Relevo de nuevos eventos pasa de handoff 0 a 10 bajo polvo, sin seleccionar los materiales translúcidos intermedios. RP sin cambios salvo versión; daño, empuje, sonido, distancia y 24 núcleos conservados.

Pasan **371 pruebas automáticas, diez escenarios BDS, cinco sondas controladas y cinco lecturas legacy**. Las sondas prueban antes/después/subconjunto de llamada, continuación parcial e iluminación; no son cortes eléctricos ni validación de Player. Dos fallos del instrumento quedan preservados: consumo de respuestas de consola junto al barril y selección de los últimos sólidos de la sonda. Repetidos solo los casos afectados, sin cambiar el candidato. Barril con siete diamantes y apoyo intactos; recuperación completa. [Evidencia, intentos y límites](evidencias/0.1.16/README.md).

Caída + formación: ladera 8,658→7,495 s; bosque 12,210→8,194 s; agua 8,855→7,521 s. La preparación subió en ladera/bosque y bajó ligeramente en agua; no se atribuye mejora uniforme. Coste de 67 grupos: mediana 31 ms, máximo 44 ms, máximo 3 ms dentro de fillBlocks. Son relojes BDS sin clientes, no FPS/TPS. La incertidumbre de intención sin recibo durable ya existía en una celda; ahora puede abarcar hasta 64. Reproducción y límites explícitos en la evidencia.

**Condición visual abierta.** Usuario confirma PC Bedrock 1.26.65, gráficos sofisticados sin Vibrant Visuals para «Feedback improves». La sonda registra raíz dentro de roca y luz 0 dos ticks antes de observar handoff 10; no demuestra el algoritmo ni el píxel de RenderDragon. La corrección elimina el cambio de material posterior, pero no esa lectura de luz. No se declara cerrada la silueta negra.

Estudio R8 terminado: [día, noche y pendiente](previews/meteorito/revision_08/index.html), cuerpo ancho/fracturado de 281 celdas con tres fragmentos bajos; 24 núcleos, tres expuestos, atlas actuales idénticos. Geometría/UV comprobadas. No integrado: espera revisión de la forma y cierre del negro conforme a la condición del usuario. Noche de estudio sin brillo ni exposición añadidos; no sustituye al cliente.

SHA-256 `fc67704c872024fe791689930f209257eef45eeba3b1663d3b28849d48b12627`. 109 archivos/36 JSON iguales entre compilado, paquete, aislado restaurado e instalación. Sports conserva 365 archivos; propiedades y 16 paquetes anteriores intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_191303_227060724`. Puerto TCP 19132 comprobado; Evento/Cámara/Diagnóstico ON, reducido OFF y sin evento activo al cierre. No se inició impacto en el compartido. [Entrega](evidencias/0.1.16/entrega_verificada.json), [estado](evidencias/0.1.16/estado_final.json).

Se actualizan índices, plan, historial, funciones para diseñador y el guion único, con una caída nocturna de revisión sin repetir los lotes anteriores. Retirada únicamente la caché temporal `.test-root-presentation` creada en este tramo (88 archivos); su log se conserva. Ningún hito Hecho ni validación humana nueva. **Nueva instrucción del usuario: máximo dos subagentes en las tareas siguientes.**

## 2 de diciembre de 2026 · aprobación de impacto por grupos y fractura

**En desarrollo.** El usuario aprueba `Dimension.fillBlocks` por posiciones, descarta `createExplosion`, exige respaldo de registros anteriores y menú simple. Aprueba cuerpo ancho/fracturado con 2–3 fragmentos bajos de corteza, 24 núcleos y texturas conservadas. Condición de integración visual: vistas día/noche/pendiente y cierre de silueta negra. [Diseño aprobado](docs/disenos/propuesta_impacto_agrupado_y_fractura.md).

Se distribuye implementación de grupos/recuperación, vistas de estudio y auditoría BDS entre tres ayudantes; coordinación revisa presentación, evidencias, empaquetado y documentación. Candidato técnico previsto 0.1.16, todavía no publicado. Ningún resultado de prueba ni hito Hecho atribuido al candidato en este punto.

## 2 de diciembre de 2026 · feedback improves y sonda de explosión

**Sin nueva versión ni implementación.** Revisados `feedback noche.mp4` (mismo SHA, meteor_100 de 0.1.14) y `Feedback improves.mp4` (meteor_101/102 de 0.1.15). Pasa humano limitado a sonido audible y muerte debajo; registro confirma 38,33 de daño a 0,5 bloques, salud 20→0, Survival/Peaceful. Muerte/respawn visibles; inventario completo, móvil y convivencia pendientes. Falla de presentación: destrucción escalonada y cuerpo demasiado intacto; además se observa silueta negra antes del fundido. [revisión de noche e improves](docs/feedback/revision_feedback_0_1_15.md).

Sonda aislada de API: explosión nativa con lista vacía conserva bloques, pero mata al animal y destruye el ítem suelto; filtrada retira 5 de 9 candidatos y mantiene esos efectos. `fillBlocks` retira 41 posiciones exactas en la misma llamada/tick conservando barril con siete diamantes, animal e ítem. No son pruebas con Player, recuperación ni rendimiento del evento completo. El primer intento se detuvo por residuos tardíos del fixture; evidencia conservada, limpieza corregida y tres casos finales completados. [Resultados](evidencias/revision_explosion_2026_12_02/README.md).

Se recomienda borrar grupos exactos con diario recuperable y una masa final fracturada, conservando texturas/24 núcleos. [propuesta de impacto por grupos y fractura](docs/disenos/propuesta_impacto_agrupado_y_fractura.md). El diario actual solo admite una escritura incierta; la integración aún no está programada. No se genera `.mcaddon` ni reinicio compartido; compilado aislado restaurado y BDS local detenido. Ningún hito Hecho.

## 2 de diciembre de 2026 · empuje, audio y caída 0.1.15

**0.1.15 publicada e instalada.** Empuje obligatorio, cuatro controles administrativos, audio lejano atenuado y caída sin cancelación por ocupantes. Corrige tierra/césped nativos y acelera destrucción/relevo. Pasan 354 pruebas y ocho escenarios BDS; 108 archivos/36 JSON cotejados. Arte, 24 núcleos, Sports y propiedades intactos. Cliente **Por validar**.

Solicitud expresa: empuje obligatorio y sin interruptor; estar debajo no debe cancelar el meteorito, sino aplicar golpe/empuje. Se conserva máximo 40 y mitigación nativa; custodia previa al daño. Se reintenta el impulso cada diez ticks con máximo ocho intentos por evento/tick, sin TP directo ni por vehículo ocupado. Apoyo inseguro permanece mientras se impulsa a su ocupante; la espera no caduca en cancelación. No se repite daño. Cámara y diagnóstico conservan preferencias; un Empuje antiguo OFF se integra como ON.

Audio de caída/explosión para toda la dimensión, con o sin cámara: ganancia `0.18+0.82/(1+d/160)` sobre distancia física 3D. No hay corte a 160; piso perceptivo Por validar. Se mantiene el aviso a Nether/End. Texturas/modelo/geometría/mineral no cambian.

El feedback 0.1.14 muestra dos conflictos de terreno y golpes aplicados; no prueba que el jugador causara la cancelación. La sonda BDS demostró tierra con `dirt_type=normal`, ausente en el primer doble. Se corrigió el filtro de conciliación y el diario, manteniendo contenedores/datos ajenos protegidos. [Revisión del vídeo](docs/feedback/revision_feedback_0_1_14.md).

Optimización final: ocho destinos base y hasta 160 operaciones/16 destinos, con margen adicional cooperativo de 3 ms después del octavo. La primera variante ralentizó el bosque; se conservó y descartó. La segunda recuperó el baseline sin apenas mejora. La definitiva se mide en los mismos planes; no son FPS/TPS ni garantía de cliente. Se conservan también el fallo real de suelo, la sonda y los errores iniciales de fixture. [Intentos y comparación](evidencias/0.1.15/README.md).

Inicio del relevo tras construcción: ladera 3,002→2,152 s; bosque 3,157→2,263 s; agua 3,099→2,149 s. Una ejecución por escena, tiempos BDS sin clientes. Instalación y arranque comprobados a las 17:51; estado: Evento/Cámara/Diagnóstico ON, reducido OFF, empuje obligatorio y sin evento activo.

Paquete SHA-256 `2b950438ea71ab949b9590200c1b3ba4783fb18e32e77e8633ede34ea999b37e`. Compilado, paquete, BDS aislado e instalación coinciden en 108 archivos/36 JSON; 15 paquetes anteriores intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_175110_508458436`. Sports conserva sus 365 archivos y las propiedades no cambian. No se inició un impacto en el compartido. [Cotejo](evidencias/0.1.15/entrega_verificada.json).

Se actualizan plan, historial, funciones para diseñador e índices. Los vídeos anteriores ya no estaban en la carpeta: sus referencias se conservan como texto, con informes/huellas, sin afirmar que este trabajo los borró. [Disponibilidad](evidencias/0.1.15/disponibilidad_originales.json).

Estado humano: **No probado / Por validar para 0.1.15**. Sin etiquetas de dispositivo inferidas ni hito Hecho. Se mantiene un [guion único y breve](PRUEBA_VISUAL_0_1_12.md), sin repetir lotes anteriores; producción/PvP permanecen pendientes de inventario, muerte/respawn y compatibilidad real.

## 2 de diciembre de 2026 · feedback de caída y optimización 0.1.14

El vídeo «Feedback caida.mp4» (212,217 s) se revisa completo por muestreo y en detalle en ambas caídas. **Daño Pasa según el usuario para el golpe mostrado:** supervivencia, 8,3 bloques, daño 17,01 y salud 20→2,99, en Peaceful. No se acredita muerte/respawn ni conservación regional de inventario. El regreso inmediato durante el golpe coincide con la salida de cámara por daño. La primera cámara vuelve con fundido; persisten pausas durante descenso y oscurecimiento de entidad. Dispositivo/modelo exactos no aportados; sin etiquetas humanas inferidas. [Revisión, tiempos y avisos](docs/feedback/revision_feedback_caida_0_1_12.md).

**0.1.14 publicada e instalada a las 17:00.** Optimización interna de la ruta oficial: hasta 32 relecturas de aire/líquido ya confirmado por tick, manteniendo presupuesto 96 y máximo ocho escrituras. Cualquier cambio ajeno vuelve a conciliación normal; no se omiten guardias ni se cambia el plan. Misma trayectoria, daño y texturas. Sin nuevo interruptor ni esquema de datos.

**338/338 pruebas y cuatro escenarios BDS pasan.** Pendiente, copa amplia, agua y reinicio; planes idénticos a 0.1.12, 24 núcleos, volúmenes y limpieza cotejados. Formación después del impacto: 4,400→3,674 s; 6,415→5,085 s; 4,494→3,777 s. Relevo de entidad 0,738–1,351 s antes. Una ejecución por escena, registros de servidor; no FPS/TPS ni prueba de cámara cliente. La mejora no elimina las pausas del descenso ni acredita resolver el oscurecimiento. [Resultado](evidencias/0.1.14/auditoria/verificacion_final.json).

Compilado, paquete, copia aislada e instalación coinciden en 107 archivos/36 JSON. SHA-256 `0a2948440f8ce8fb5f29821d89aa14256ff6fb4e54e76ed57a06d0484807ef54`. Sports conserva 365 archivos; propiedades y 14 paquetes anteriores intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_170026_23231431`, listener TCP 19132 comprobado y meteor_96 recuperado en open. No se inició un impacto en el compartido. [Entrega](evidencias/0.1.14/entrega_verificada.json).

Texturas pendientes de la siguiente indicación del usuario. Percepción 0.1.14 Por validar; ningún hito Hecho ni apertura de producción/PvP.

## 2 de diciembre de 2026 · 0.1.13 oficial y menú simplificado

El usuario declara oficial la última formación y autoriza quitar interruptores innecesarios. Se retiran Excavación controlada, Terreno adaptable, Cráter adaptable, Formación al impacto, Despeje al paso y Relevo fluido del menú y los valores anunciados por comando. Quedan Evento, Duración reducida, Cámara, Empuje y Diagnóstico. Ajustes de variantes antiguos OFF se oficializan; preferencias administrativas, parcela, exclusiones y eventos guardados se conservan. [Diseño autorizado](docs/disenos/oficializacion_0_1_13.md).

**Publicada e instalada a las 16:45.** 334/334 pruebas pasan; ensayo administrativo BDS pasa, sin impactos ni clientes. Pruebas añadidas verifican migración, nuevo evento, callbacks de menú y registro. El primer intento conservó dos errores de fixture; el ensayo nativo inicial esperaba rechazo sintáctico y observó el rechazo del guard real: «[Venue] Ese ajuste ya forma parte del meteorito oficial y no se puede cambiar.». Se corrigió la expectativa y pasaron los seis controles retirados y los cinco permitidos. [Evidencia e intentos](evidencias/0.1.13/README.md).

107 archivos/36 JSON coinciden entre compilado, paquete, aislado e instalación. SHA-256 `58141acf6237d2d1f7956ae107096b6aede84131392f4f6bf163b79034b416d6`. Arte, cámara y algoritmos de terreno conservan la 0.1.12; no se repiten ni se contabilizan sus 15 ensayos destructivos como nuevos. Sports conserva 365 archivos; propiedades y 13 paquetes anteriores intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_164537_482162771`, TCP 19132 abierto; meteor_96 continuó en open después del reinicio. No se inició un impacto en el compartido.

La oficialización es una decisión del usuario; no se marca Hecho ningún hito ni se habilita producción/PvP. El usuario considera correcto el daño mostrado en «Feedback caida.mp4» y solicita revisar más la caída; texturas pendientes de su siguiente comentario. La revisión del vídeo se documentará por separado, sin atribuir validaciones de muerte/inventario no observadas.

## 2 de diciembre de 2026 · feedback 0.1.11 y correcciones 0.1.12

**Por validar: 0.1.12 publicada e instalada; cierre comprobado a las 16:29. 330/330 pruebas automáticas y 15/15 escenarios BDS pasan.** El usuario confirma mantener 24 núcleos, pide retirar falsos rechazos por madera/arena/vegetación y aprueba Relevo fluido ON. No cambia la distancia aprobada ni se abre producción/PvP.

Se revisó `feedback.mp4` completo por muestreo y con detalle en 03:01–03:16 y 04:50–05:28. Dura 328,633 s; sus 120 fps de contenedor no miden el juego. Se ven cuatro búsquedas, paisaje incompleto, silueta negra antes del fundido, detenciones y regreso brusco; **la cámara sí regresa en esta grabación**. Vetas decorativas hacen confusa la diferencia entre roca y núcleo. El usuario afirma que la textura mejoró; no se atribuye Pasa al lote completo. Dispositivo/modelo/cliente exactos no aportados. [Tiempos, avisos y evidencia](docs/feedback/revision_feedback_0_1_11.md).

La corrección separa despeje real y sólidos finales, con dos intenciones/cursores persistidos y recuperación intermedia (esquema 4). La masa espera la pose asentada F42; cámara normal vuelve al confirmar el relevo, con fundido breve y consulta acotada de vistas. La entidad R6 aprobada permanece idéntica; corteza derivada sin falsas vetas y 24 núcleos con señal lila. No se promete coincidencia exacta de vetas decorativas del vuelo con cada núcleo final. Materiales ordinarios se clasifican por componentes, manteniendo contenedores y datos especiales. El halo informa del bloque causante real. [Diseño y límites](docs/disenos/diseno_relevo_0_1_12.md).

Se conservó un intento de suite con un fallo del doble de presentación; se añadieron las funciones nuevas al doble y la suite completa pasa. Pruebas de diario incluyen interrupción entre pasos, intención antes de escritura, no adoptar sólidos ajenos, líquidos, lectura legacy y pérdida natural de caras de enredadera. El apoyo de ocupantes considera el estado intermedio real, no una roca futura. [Logs y alcance](evidencias/0.1.12/README.md).

Los 15 escenarios nativos cubren materiales ordinarios, líquidos, contenedores, dos puntos de cancelación/reinicio, relevo temprano y recuperación. La enredadera cambió nativamente de caras 12→8 tras perder un apoyo y completó sin conflicto. En caída interrumpida se observaron 20 despejes, cero núcleos y solo aire definitivo confirmado; el volumen se restauró. El barril vecino produjo el rechazo conservador esperado con siete diamantes y su apoyo intactos; recuperación normal sin saltar celdas. Ensayos sin clientes y reinicios controlados; no acreditan percepción ni Player. [Cierre nativo](evidencias/0.1.12/auditoria/verificacion_final.json).

SHA-256 `ee7ace57445eccbf919d24caaa33ac72347064b410269b8954553f0064574b59`. Compilado/paquete/BDS aislado/instalación coinciden en 106 archivos/36 JSON. Sports conserva 365 archivos; propiedades, atlas/modelo R6 y 12 paquetes anteriores intactos. Respaldo `venue/integracion_servidor/respaldos/20261202_162825_172458863`, listener TCP 19132 y carga conjunta comprobados. Relevo fluido ON y sin evento activo; no se inició ningún impacto en el compartido. [Paridad](evidencias/0.1.12/entrega_verificada.json), [registro y consulta](evidencias/0.1.12/despliegue.log).

No hay resultado humano 0.1.12 ni hito Hecho. Un único [guion de caída, mineral y limpieza](PRUEBA_VISUAL_0_1_12.md) concentra la revisión; no se repite el lote de inventario.

## 2 de diciembre de 2026 · orden documental y limpieza posterior a 0.1.11

Por solicitud del usuario se crea [un índice de entrada](README.md), se trasladan 28 documentos históricos a `docs/` y se conservan en raíz el plan, historial, changelog, funciones, diseños vigentes y guion actual. Las dos propuestas de nombre similar tienen contenido distinto y se guardan separadas. Se corrige el README técnico desactualizado y la identificación de atlas R6 aprobado/cuerpo comparativo rechazado.

Retirados 807 temporales (63,42 MiB): 719 fotogramas intermedios de R1–R3 y 88 archivos de caché. Se conservan las dos portadas del visor R3, vídeos finales, grabaciones originales, referencias, modelos, resultados, paquetes y respaldos. [Detalle y trazabilidad](docs/mantenimiento/2026-12-02_orden_y_limpieza.md).

**Sin nueva versión, compilación, paquete ni reinicio por este tramo.** La validación humana sigue pendiente; no se marca ningún hito Hecho. Comprobados 793 enlaces locales en 111 documentos/visores: cero rotos. Las huellas de 2.123 archivos protegidos permanecen idénticas. El servidor sigue activo; no se atribuyen nuevas pruebas de juego.



## 2 de diciembre de 2026 · integración R6 y despeje 0.1.11

**Estado: Por validar; 0.1.11 publicada a las 15:21 e instalada automáticamente a las 15:21 del 02/12/2026.** El usuario aprobó la textura del cuerpo de entidad R6, rechazó el mosaico de cuerpo de bloques del minivídeo y autorizó integrar las correcciones anteriores. Confirmó Despeje al paso ON. Se limpiaron primero 2.052 fotogramas intermedios reproducibles (135,7 MiB), conservando fuentes, referencias, vídeos finales y paquetes previos. [Registro](evidencias/0.1.11/limpieza_temporales.json).

Atlas aprobado intacto; proyección por 335 coordenadas, 24 núcleos y misma geometría de entidad. Cuerpo completo, corredor derivado de modelo/rotación, protección de contenedores y reloj que espera cada tramo confirmado. Relevo al terminar masa/corredor, sin esperar el exterior. Esquema 3 e intención de daño único antes de ocupación; hadImpact mantiene compromiso final. Nuevo plazo de 120 s para formar después del sondeo. [Diseño](diseno_despeje_0_1_11.md).

Primer candidato BDS: pasan pendiente, relevo temprano y obstáculo alto. El relevo nativo retiró la entidad en building con 563/598 destinos y 24 núcleos. La caída en pendiente tardó 13,33 s, por el presupuesto heredado. Se conservó el intento y se limitó la variante a 96 unidades lógicas y 8 destinos por tick, comprobando ocupación en todos ellos; sondeo/limpieza/ruta antigua siguen 32. Segunda medición de la misma pendiente: 8,04 s (−39,7%), formación final 0,67 s. No son FPS de cliente. La fixture adicional de copa extensa detectó diferencia en comparación final: **Falla del ensayo conservada**. El diagnóstico aisló dos hojas exteriores al plan con decaimiento distinto en las copias, en (−7,226,−7) y (−7,228,−7). El ensayo final fija randomTickSpeed 0 solo para los escenarios de copa y restaura 1, conservando comparación integral; ya pasa ese caso. [Diferencias exactas](evidencias/0.1.11/auditoria/intento_02/copa_diferencias_02.json).

Revisión del compartido previa al despliegue: meteor_82 de 0.1.10 estaba en conflict desde 14:30, retirada 420/771, por «Escritura protegida: minecraft:vine en -36,106,-93.». Se prepara excepción estrecha: enredadera vecina con datos nativos conocidos durante limpieza de impacto confirmado y apoyo propio; no cambia construcción, rollback ni protección de inventario/datos. Ensayo aislado de enredadera pasa. Barril añadido después del impacto: rechazo conservador, apoyo y siete diamantes intactos; al resolver el obstáculo en la fixture, recuperación normal completa sin saltar celdas. Tras instalar 0.1.11 se usó recuperación normal: meteor_82 terminó su limpieza a las 15:21:51 sin saltar celdas. Consulta de las 15:22:42: «Sin evento activo.», Despeje al paso ON; reducido OFF. No se lanzó otro impacto en el compartido. [Registro literal](evidencias/0.1.11/despliegue.log).

**296/296 pruebas automáticas y 15/15 escenarios BDS del compilado final pasan**, incluidos líquidos, contenedores, cancelación y reinicios antes/después de retirar la entidad. 104 archivos/36 JSON cotejados entre compilado, paquete, aislado e instalación compartida. Atlas R6 y editable aprobados intactos; Sports 1.10.50 (365 archivos), propiedades del servidor y paquetes anteriores intactos. SHA-256 `2f5c1f6ee34d4e77b391615bc21e711d5886825e60b48ae40e7f41b606027071`. Respaldo `venue/integracion_servidor/respaldos/20261202_152128_86713007`; arranque conjunto y listener 19132 comprobados. [Paridad](evidencias/0.1.11/entrega_verificada.json).

**Resultados humanos nuevos: No probado.** Ningún hito Hecho. [Evidencia de este lote](evidencias/0.1.11/README.md), [guion visual único](PRUEBA_VISUAL_0_1_11.md).

Este archivo registra lo realizado y los resultados con su alcance exacto. No sustituye las decisiones del usuario ni convierte una revisión documental o una suite automática en validación de juego.

## 2 de diciembre de 2026 · texturas R6 desde el nuevo vídeo

**Estado: candidato Por validar, sin integrar.** El usuario considera que R5 puede mejorar y pide basarse en las texturas del vídeo «referencias», «no copiar el meteorito». Archivo encontrado: [referenicas.mp4](referencias/referenicas.mp4), 10,026667 s, 1280×720/24 fps de archivo. Se inspecciona a intervalos de un segundo y en detalle a 1,5/7,5 s. No es prueba de juego ni autoriza copiar la forma o la transformación del vídeo. [Análisis](models_src/meteorito/revisiones/revision_06/materiales/analisis_referencia.md).

Se prepara R6 conservando el modelo propio: placas amplias, corteza gris violácea más neutra, fracturas y labios interrumpidos, detalle mineral subordinado y núcleo con islas oscuras entre vetas violeta/cian. La primera muestra tenía límites poligonales demasiado continuos y retícula de rombos sobre el cuerpo; se archiva en `materiales/iteracion_01`. La segunda abre las uniones, agrupa bandas internas y reduce los máximos claros continuos. Tras el giro comparativo, la tercera añade planos astillados dentro de las placas grandes del atlas; conserva los PNG de bloques y mapas emisivos de la segunda, archivada en `iteracion_02`. La revisión independiente señala repetición residual en superficies grandes y diferencia de escala entre algunas placas de entidad y bloques; no se oculta ese límite.

Bloques 16×16 opacos, siete colores de corteza/trece de núcleo; atlas 512×512 y alfa conservado. Ambos editables cambian solo nombre y PNG incrustados frente a R5: geometría, UV, huesos y animaciones iguales. MCP pasa árbol, inclusión de nodos y cubos degenerados, con pruebas de defecto. **Cotejo técnico Pasa; apariencia R6 No probado por el usuario.** No se ejecuta suite de gameplay al no cambiar addon/recursos instalados. [Comprobaciones](evidencias/revision_visual_r6/candidato_verificado.json).

[Comparativa y referencia aplicada](previews/meteorito/revision_06/index.html): R5/R6 sobre los mismos modelos, iluminación de estudio plena y atenuada al 35%, sin humo ni bloom. Minivídeo local de materiales; no ensaya caída, destrucción, iluminación Bedrock ni FPS móvil. No se añaden etiquetas humanas ni se marca Hecho.

Compilado, paquete e instalación conservan los 97 archivos de 0.1.10; R5, R3, generador de integración, Sports y propiedades del servidor mantienen sus huellas. No hay nueva versión, empaquetado, instalación ni reinicio. Destrucción/encaje continúa diagnosticado y pendiente; inventario/PvP/compatibilidad siguen en espera. [Diseño](docs/disenos/diseno_visual_r6.md).

## 2 de diciembre de 2026 · feedback de apariencia y candidato R5

**Estado: candidato artístico Por validar, sin integrar; corrección de destrucción En desarrollo, todavía en diagnóstico.** El usuario considera R4 «muy simple y poco llamativo», conserva «la forma del meteorito esta bien» y pide moodboard, investigación y minivídeo antes de aplicar el diseño. Resultado de aceptación estética R4: **Falla según valoración del usuario**; forma aceptada en su mensaje, sin cerrar las demás validaciones. No se atribuye aprobación al material R5.

Evidencia correcta: Video apariencia.mp4 (`Video apariencia.mp4`, original no disponible en la carpeta actual), 116,433403 s, 1920×1080, 120 fps del archivo; no mide FPS del juego. La carga inicial de 3,4465 s solo contenía pausa y fue sustituida. Interfaz de PC visible; equipo/dispositivo exacto no informado. Entorno: selva, ladera, hojas y árboles, agua próxima. El chat identifica meteor_82, 771 destinos, 1249 lecturas de copa y sitio −35,104,−93. Caída visible aproximadamente 45–48 s, retorno de cámara cerca de 52 s; acercamiento 87–116 s muestra cuerpo minable y tierra/hojas en el encaje. Aviso observado: «[EVENTO] Necesitas un pico de diamante o netherite.» Los avisos de núcleo sellado descartan atribuir sin más esa toma tardía a la entidad visual; no se inspeccionaron entidades nativas en ese instante. [Análisis y textos](evidencias/revision_0_1_11/diagnostico/video_actual.md).

Diagnóstico: el plan recorta masa contra suelo; solo habilita destrucción de destinos previamente incluidos y no de todo el corredor alto. La cola y el visual progresan de forma independiente. Registro meteor_82: 12,664 s en construcción, 0,636 s de relevo. Reproducción pura de pared: 45 celdas del volumen de muestra quedan ocupadas por piedra. Son hechos del código y de la reproducción, no una reconstrucción de todas las celdas del vídeo. **La corrección no está aplicada.** [Informe](evidencias/revision_0_1_11/diagnostico/auditoria_forma.md).

Preparado R5 aislado: grano mineral agrupado, fracturas y biseles selectivos, matriz oscura del núcleo y violeta/cian. Fuentes primarias de Blockbench y SLYNYRD documentadas, sin copiar texturas. Dos editables conservan geometría/UV/animaciones y cambian solo nombre/PNG. Bloques 16×16 opacos; atlas 512×512 con alfa idéntico. MCP: tres comprobaciones aplicables sin errores/advertencias, con controles de defecto; límite de bloque omitido por no aplicar a entidad. No se repite suite de runtime porque no cambia código ni recursos instalados.

[Minivídeo](previews/meteorito/revision_05/mini_video_r5.mp4): 22 s, 1600×900, 20 fps de codificación, R4/R5 con idéntica luz/cámara. Entidad y cuerpo de 335 celdas/24 núcleos, luz de estudio diurna/atenuada, sin humo. **No es captura Bedrock ni ensaya destrucción.** [Moodboard aplicado](previews/meteorito/revision_05/index.html), [diseño y límites](docs/disenos/diseno_visual_r5.md). R5: **No probado por el usuario**.

Compilado/paquete/instalación 0.1.10 conservan sus 97 archivos y fuente TS anterior; Sports, propiedades del servidor y R3 intactos. No hay nuevo `.mcaddon`, despliegue ni reinicio por este tramo. [Cotejo](evidencias/revision_0_1_11/candidato_verificado.json). Inventario, PvP y compatibilidad de partido siguen en espera. Ningún hito Hecho.

## 2 de diciembre de 2026 · revisión visual R4 / 0.1.10

**Estado: Por validar; 0.1.10 publicada a las 13:54 e instalada a las 13:55 del 02/12/2026.** Por petición del usuario se dejan en espera las demás tareas y se prioriza el aspecto del meteorito. Leídos `moodboard.jpeg` y el vídeo nuevo `gemini_generated_video_b1998c8c.mp4`, 10,0267 s / 1280×720 / 24 fps del archivo. Son referencias generadas, no pruebas Bedrock. Se mantiene la dirección Minecraft y violeta/cian.

Tres ayudantes separan materiales, auditoría de forma y partículas; el coordinador integra y compara. Hallazgos: discontinuidad entre atlas de entidad R3 y corteza de bloque 0.1.9; pérdida inevitable de salientes subbloque al relevo; polvo de relevo con vida nominal hasta impacto +4,8 s. Se preparan recursos R4 aislados y comparativas con cámara/luz iguales. La primera textura resultó demasiado repetitiva en el cuerpo completo; la segunda reduce contraste interno y conserva planos amplios. La primera permanece archivada. [Diseño y límites](docs/disenos/diseno_visual_r4_0_1_10.md). Todavía no se atribuye validación visual ni cierre de hitos.

Implementado: tres PNG R4 (corteza/núcleo/atlas), cuatro efectos derivados con estela concentrada y polvo bajo más breve. Mantiene 16×16, atlas 512×512, 24 núcleos y luz 8. Se conserva geometría, UV, animaciones, trayectoria, audio, textos, cámara, sondeo, inventario y todas las mecánicas. El anillo sigue igual. Materiales comparten paleta/patrón, pero la grieta grande de la entidad no se convierte en una grieta única continua sobre bloques.

**259/259 pruebas pasan**, tipos y build comprobados: 97 archivos/34 JSON. Cotejo independiente y script reproducible: exactamente diez archivos distintos frente a 0.1.9; 87 idénticos. Fuentes y scripts solo difieren en versión. MCP: cero errores/advertencias en cuatro comprobaciones, todas sensibles a defectos de control. Renders de entidad/cuerpo con luz y cámara iguales y vídeos de partículas con calendario V3; sin evidencia de cliente. No se repiten ni se atribuyen a 0.1.10 los diez escenarios de terreno de 0.1.9. [Evidencia](evidencias/0.1.10/README.md), [visor](previews/meteorito/revision_04/index.html), [guion único visual](docs/pruebas/PRUEBA_VISUAL_0_1_10.md).

Entrega: SHA-256 `fd8ad3ede42f8d4b28995ddbc10898ea637e4681408d71290ccb87aac6292a3c`. Compilado/paquete/instalación coinciden; Sports 1.10.50 (365 archivos), propiedades del servidor, R3, referencias y paquetes previos intactos. Respaldo `20261202_135503_608017373`; arranque y TCP 19132 comprobados. La primera consulta de disponibilidad coincidió con el reinicio; el cotejo completo posterior pasó. Consulta de las 13:55: sin evento activo, evento/excavación/cámara/empuje/terreno/cráter/formación ON, reducido OFF. No se lanzó un meteorito en el mundo compartido para comprobar esta entrega. [Paridad](evidencias/0.1.10/entrega_verificada.json), [registro](evidencias/0.1.10/despliegue.log).

Revisión humana: **No probado** para materiales, emisión, estela/polvo, relevo y fluidez. Inventario, muerte/respawn, PvP y compatibilidad de partido siguen en espera por petición del usuario. Sin hito Hecho ni etiquetas humanas nuevas.

## 2 de diciembre de 2026 · formación y experiencia 0.1.9

**Estado: Por validar; 0.1.9 publicada e instalada automáticamente el 02/12/2026 a las 02:40.** El usuario pidió destrucción al paso de la entidad, regreso de cámara breve y forma más circular. Confirmó **Formación al impacto ON**, con formación 0.1.8 OFF como respaldo. Después aportó el documento del diseñador y una imagen conceptual, y aprobó opción B con anillo oscuro, 2–3 vetas visibles, máximo 3 bloques de profundidad y 24 núcleos totales, sin fuego ni recompensa adicional de evento.

Vídeo (`Feedback crater.mp4`, original no disponible en la carpeta actual) de 145,450068 s revisado: toma quieta aproximadamente 20–63 s, cuerpo oscuro escalonado, copas sobre los restos y limpieza posterior. El diseñador reporta valoración positiva de transición/excavación/limpieza; se registra como su valoración, sin convertirla en cierre de hitos ni inferir dispositivo. [Documento](docs/feedback/feedback_in_game_y_ajustes_v0_1_9.md), [contacto temporal](evidencias/revision_0_1_9/contacto_5s.jpg), [imagen conceptual](referencias/Gemini_Generated_Image_fi1zk2fi1zk2fi1z.jpeg).

Implementado: destinos ordenados por contacto de la trayectoria y por columna descendente, escritura durante caída, retorno a contacto +80 ticks independiente de la cola y anuncio aproximado persistido una sola vez. Coordenadas exactas del sitio automático solo con Diagnóstico ON para operadores; inicio/retorno de cámara rutinarios silenciados. Masa rígida R3 recortada contra relieve, tres núcleos bajos expuestos de los 24, textura de corteza 16×16 con biseles y hasta 24 superficies de borde en basalto/pizarra. Copas conectadas de la misma especie, no persistentes, con barrido radio 2/+8 y halo; no expansión ilimitada ni modificación de inventarios/datos. El anillo se omite en líquido y permanece tras la limpieza confirmada. [Diseño y límites](docs/disenos/diseno_formacion_0_1_9.md).

Persistencia: base y progreso en bancos alternos enlazados por un único puntero, intención confirmada antes de mutar y snapshot completo al cambiar de fase. Esquema 2 mientras existe un evento nuevo impide que el lector anterior ignore ese progreso; sin evento vuelve a 1. Se caracterizó la ruta previa con 210 pruebas antes del cambio. Dos revisores comprobaron cortes y vínculos de cursor/rebases. Una simulación de 509 destinos redujo caracteres escritos de 66.689.935 a 139.533 (−99,79%); no mide rendimiento BDS ni explica por sí sola los 42,851 s del vídeo/log anterior. [Medición pura](evidencias/0.1.9/diario_comparacion.json), [auditoría](evidencias/revision_0_1_9/auditoria_ayudante.md).

Incidencias corregidas durante revisión: intención previa de una escritura con readback interrumpido, rebase de hoja seguido de pausa sin progreso y conservación del `before` de suelo al reanudar sobre aire/agua propia. Pruebas directas de Venue cubren recuperación, hueco ajeno y variante guardada anterior. No se omiten guardias para ganar velocidad.

Primer ensayo BDS conservado: pendiente, acantilado, agua, lava, contenedor, cancelación y reinicio en construcción pasan. **Falla cancelación durante caída**: se observó un tronco borrado en fase falling con 12/543 celdas, la recuperación terminó, pero la comparación del volumen difirió. La excepción de decaimiento vegetal omitía también hojas borradas por una escritura confirmada; la corrección nueva distingue el prefijo confirmado (`índice < cursor`) de un intento incierto o una hoja ya desaparecida antes de escribir. Se conserva evidencia y se repitieron los diez escenarios con el compilado final. [Primer intento](evidencias/0.1.9/intento_01_previo_recuperacion/bds_impact_formation_resultados.json).

**259/259 pruebas automáticas y diez escenarios BDS pasan en el compilado final:** árbol alto, pendiente, acantilado, agua, lava, contenedor, cancelación/reinicio durante caída y cancelación/reinicio durante construcción. Tipos, build y enlaces de recursos comprobados: 97 archivos/34 JSON. El tronco se retiró antes del impacto con cursor 12/543; rollback de cancelación/reinicio recuperó el volumen completo. El árbol alto perdió su copa alcanzada conservando un control exterior. Los cinco cuerpos terminados mantuvieron 24 núcleos; los secos incluyeron 24 piezas de borde y agua/lava ninguna. El cofre conservó siete diamantes con oráculo calibrado. Son ensayos sin clientes y reinicios limpios, no cortes eléctricos ni validación visual. [Resultados y límites](evidencias/0.1.9/README.md).

Equipo: terreno implementó volumen rígido/copas y auditó persistencia; presentación implementó retorno/barrido y anillo/núcleos expuestos; ayudante auditó vídeo/logs y preparó diez escenarios BDS; coordinador integró diario, sondeos, textos, textura, pruebas y entrega. [Guion único breve](docs/pruebas/PRUEBA_FORMACION_0_1_9.md) y [documento para diseñador actualizado](FUNCIONALIDADES_PARA_DISENADOR.md).

Entrega: SHA-256 `98ac11c605d506af41798f754aabbe0e6a4b1f55e5e5d9be6618c9a0ece2a995`; 97 archivos idénticos entre compilado, paquete, BDS aislado final e instalación compartida. Sports 1.10.50 (365 archivos), server.properties, arte R3 y paquetes 0.1.0–0.1.8 conservan sus huellas. Respaldo previo `20261202_024032_550489854`, arranque conjunto y TCP 19132 comprobados. Consulta a las 02:43: sin evento activo; evento/excavación/cámara/empuje/terreno/cráter/formación ON, reducido OFF. No se inició un impacto compartido para comprobar la entrega. [Paridad](evidencias/0.1.9/entrega_verificada.json), [registro](evidencias/0.1.9/despliegue.log).

Revisión humana del lote: **No probado** para retorno breve, forma/textura/anillo, copas y limpieza con Player. Muerte/respawn/inventario y partido simultáneo permanecen pendientes. Ningún hito Hecho ni etiquetas humanas nuevas.

## 2 de diciembre de 2026 · cráter adaptable y espera 0.1.8

**Estado: Por validar; 0.1.8 publicada e instalada automáticamente el 02/12/2026 a las 01:43.** El usuario aceptó el comportamiento mostrado en «feedback update» y la distancia de 0.1.7; solicitó únicamente cráter destructivo adaptado al relieve y, después, menor espera al detectar terreno aleatorio. Confirmó Cráter adaptable ON para el lote. También pidió un documento de funciones para su diseñador.

Vídeo de 62,966733 s, 1920×1080/120 fps de archivo: se observa caída, regreso al jugador y masa entre árboles al acercarse. Se registra aceptación verbal del alcance mostrado, sin inferir modelo de dispositivo, FPS percibido o validación de inventario/PvP. [Contacto](evidencias/revision_0_1_8/contacto_4s.jpg).

Implementado: depresión local de radio 7 y profundidad máxima 3, recortada según apoyo/salidas; un destino por celda, 24 núcleos. Cráter permanente tras confirmar, recuperación previa a confirmar, líquidos conservados sin cubeta y contenedores/datos protegidos. `adaptiveCrater` opcional conserva variante persistida anterior; OFF conserva cuerpo sin cráter 0.1.7. Intención de escritura del cráter confirmada por celda después de inspección, para no reconstruir extracciones ajenas al recuperar. No cambia R3, presentación, audio, daño ni distancia 128–256.

Optimización: 5.292 lecturas frente a 10.800, mismo plan y guardias en pruebas; presupuesto 32/tick sin aumentar. Estimación 8,3 s a 20 TPS sin carga. Una medición BDS en pendiente registró **17,229→8,467 s (−50,86%)** entre sondeo y listo; la referencia anterior corresponde al candidato 0.1.7 previo a corregir hojas. Los seis inicios completados del lote nuevo registraron 8,467–9,960 s. Una observación por escenario, sin medir TPS ni tiempo total de cliente; carga inicial aparte. [Comparación](evidencias/0.1.8/comparacion_sondeo.json).

**210/210 pruebas integradas pasan**, tipos/compilación/verificación pasan, build de 91 archivos/34 JSON. **Siete escenarios BDS pasan en ese compilado final:** pendiente, acantilado, agua, lava, cofre con siete diamantes en el anillo nuevo, cancelación parcial y reinicio con lecho excavado. Comparación de volumen y contenido calibrado; cancelación/reinicio restauran suelo/líquido originales y la retirada confirmada deja cráter permanente. [Alcance, resultados y logs](evidencias/0.1.8/README.md). Un primer fallo del test nuevo de recuperación fue su reloj simulado (no alcanzaba el tick de carga); se corrigió el reloj, no se debilitó la recuperación.

Equipo: terreno implementó planificador y diez regresiones; presentación implementó apoyo seguro y muestreo reducido con equivalencia, y revisó el documento para el diseñador; ayudante preparó el ensayo Bedrock; coordinador integró ajustes, diario/rollback, compilación, pruebas, paquete y documentación. [Diseño](docs/disenos/diseno_crater_0_1_8.md), [guion único](docs/pruebas/PRUEBA_CRATER_0_1_8.md), [documento para diseñador](FUNCIONALIDADES_PARA_DISENADOR.md).

Entrega: SHA-256 `283ad2f49a5d4c656fec09f1dbe64e8e4bf4c469334a3b70b76900551b15e838`; 91 archivos idénticos entre compilado, paquete, BDS aislado e instalación compartida. Sports 1.10.50 (365 archivos), server.properties, R3 y paquetes 0.1.0–0.1.7 conservan sus huellas. Respaldo previo `20261202_014340_489135510`, TCP 19132 y arranque comprobados. Consulta a las 01:44: sin evento activo; evento/excavación/cámara/empuje/terreno/cráter ON, reducido OFF. No se lanzó un impacto en el mundo compartido para verificar la entrega. [Paridad](evidencias/0.1.8/entrega_verificada.json), [registro](evidencias/0.1.8/despliegue.log).

Revisión humana del lote: **No probado** para aspecto del cráter, espera percibida y limpieza. Permanecen pendientes muerte/respawn/inventario y partido simultáneo; las comprobaciones sin clientes no los validan. Sin hito Hecho ni etiquetas humanas nuevas.


## 2 de diciembre de 2026 · feedback aleatorio y cuerpo superficial 0.1.7

**Estado: Por validar; 0.1.7 publicada e instalada automáticamente el 02/12/2026 a las 01:01.** El usuario reportó cámara incompleta en acantilados, adaptación inversa del terreno y rechazos por peldaños, selección demasiado cercana, entidad retenida y limpieza bloqueada por personas. Confirmó 128–256 bloques con carga temporal de la escena. No hay validación nueva ni hito Hecho.

Vídeo de 137,567 s revisado por contacto temporal y registros del servidor: meteor_70/71 permanecieron en building esperando ocupantes, sin relevo. En 01:36 se ven espera y retorno de cámara. No se atribuye a R3 roto; el log no identifica la entidad concreta que bloqueó. Pruebas independientes reprodujeron corte por reloj absoluto y disolución retirada sin esperar ticks posteriores al último estado; ambos se corrigen.

Implementado: cámara por progreso/fin real con recuperación, encuadre sobre terreno; cuerpo por columnas sobre suelo intacto, recorte en precipicios y 24 núcleos sin rampas; aleatorio lejano con nueva comprobación de distancia antes de caer; construcción por colisiones de celdas; limpieza sin exclusión de proximidad. Conserva comprobación local de restauración sólida y apoyo ocupado sobre lava/sin suelo. El usuario no autorizó borrar inventarios y no se usa TP de Player. Estados persistidos anteriores mantienen su política y conciliación.

Actualización de alcance durante este tramo: el usuario autorizó destrucción permanente y eligió **destruir obstáculos y conservar el relieve**. Nuevas celdas de árbol/construcción no se restauran después de confirmar el evento; agua/lava sí se recuperan. Antes de confirmar, cancelación o reinicio mantienen rollback. Las celdas ya persistidas conservan sus flags. La clasificación distingue materiales de suelo frente a obstáculos construidos; no puede distinguir piedra natural de piedra colocada, por lo que esa piedra se conserva como relieve. No se abre un cráter permanente.

Equipo: agente de presentación implementó cámara/relevo y caracterización; agente de terreno implementó planificador superficial y regresiones; ayudante auditó el vídeo/logs y preparó el harness nativo. Coordinador integra selección, ocupación/limpieza, build, comprobaciones y entrega. [Diseño](docs/disenos/diseno_superficie_0_1_7.md), [guion único](docs/pruebas/PRUEBA_SUPERFICIE_0_1_7.md). **178/178 pruebas pasan. Seis escenarios BDS en el compilado destructivo final:** árbol (334 bloques, 24 núcleos, 77 posiciones de obstáculos sin reconstruir, tronco exterior/suelo intactos), agua (335/24, líquido recuperado), contenedores con contenido calibrado, cancelación parcial, reinicio durante relevo y carga fija a más de 8.000 bloques. Cancelación/reinicio recuperan obstáculos de ladrillo antes de confirmar. Las primeras pruebas de pendiente, precipicio, agua y lava preceden las correcciones finales de hojas/destrucción; se conserva ese alcance. Los fallos de conteo inicial, hoja desaparecida y preparación/espera del harness remoto quedan registrados; no se ocultan ni se atribuyen al cliente. [Detalle](evidencias/0.1.7/README.md).

Entrega: SHA-256 `b2946ace696ddcd39caa83d8c759a16aa2c25662e6a463a5fc74d36e50bf9562`; 89 archivos/34 JSON idénticos entre compilado, paquete, BDS aislado final e instalación compartida. Sports 1.10.50 (365 archivos), server.properties, R3 y paquetes 0.1.0–0.1.6 conservan sus huellas. Respaldo previo y listener TCP 19132 comprobados. El evento antiguo meteor_73, que esperaba en rollback con 75/267 celdas construidas, terminó automáticamente la recuperación a las 01:01:53; después el estado mostró Sin evento activo. Evento/excavación/cámara/empuje/adaptación ON y reducido OFF se conservaron. No se inició un impacto en el servidor compartido para comprobar la entrega. [Paridad y respaldo](evidencias/0.1.7/entrega_verificada.json), [registro](evidencias/0.1.7/despliegue.log).

Cliente real sigue **Por validar**: toma completa en acantilado, render inicial/remoto, fluidez móvil, resultado visual del cuerpo y limpieza con Player. No equivale a validar muerte/respawn/inventario ni partido simultáneo. Siguiente paso documentado: este lote, cierre de 0A y compatibilidad con Sports antes del MVP PvP regional. Ninguna etiqueta humana ni hito Hecho añadidos.


## 1 de diciembre de 2026 · terreno libre y botón aleatorio 0.1.6

**Estado: Por validar; paquete 0.1.6 publicado e instalado automáticamente a las 23:58 del 01/12/2026.** El usuario pidió admitir hojas y cualquier material, aclaró proteger todos los contenedores y solicitó un botón de Desarrollo para lanzar un único meteorito cerca de jugadores en chunks ya cargados. Terreno libre ON conserva el respaldo plano OFF. La nueva regla deja las exclusiones geográficas anteriores solo en ese respaldo; sus datos no se borran. V3 sigue oficial y no se añaden controles de versión.

Se admiten árboles/construcciones sin lista de materiales prohibidos. El sondeo usa componente nativo de inventario y familias de contenedores; rechaza solo si las escrituras reales o sus vecinos afectan uno. Conserva carteles, unidades dobles, anegados, mecanismos y bloques custom; recorta escrituras y puede colocar cuerpo sin foso, con 24 núcleos. Cada escritura y retirada vuelve a inspeccionar destino y seis vecinos, dentro de 32 operaciones por tick. Los datos de inventario no se copian ni reconstruyen.

Desarrollo → «Lanzar meteorito aleatorio (chunks cargados)», también `/warland_venue:aleatorio`: posiciones iniciales de jugadores del Overworld, hasta 128 candidatos, radio de cuatro chunks, ocho comprobaciones por tick y cuatro sitios sondeados. Exige la escena completa cargada y la vuelve a comprobar antes de mantenerla activa. Usa ajustes existentes, no reemplaza parcela fija, no activa calendario. Cancelación/recarga descartan la búsqueda; el formulario antiguo no cancela otra operación. Corregido un bloqueo encontrado por el ayudante: cancelar antes de escribir ya no espera a que un ocupante abandone el centro ni exige cargar terreno.

**Pruebas automáticas: 131/131 pasan. BDS aislado: 11 escenarios pasan, sin clientes.** Cuatro de terreno libre: árbol con hojas naturales, ladrillos con planta doble/cartel, cofre/barril/shulker llenos dentro, cofre lleno exterior a la huella. La comparación se calibró modificando 7→8→7 diamantes: distingue el contenido, no solo el tipo de bloque. Cuatro regresiones: agua profunda, lava, cancelación con escrituras parciales y reinicio durante relevo. Después del último ajuste de cancelación: tres casos en el compilado final, cancelación con criatura presente durante sondeo/caída y comando aleatorio sin Player. Las ocho anteriores preceden ese ajuste; no se afirma haberlas repetido en el último binario. El primer intento falló por una fixture que intentaba colocar dos veces la mitad superior del girasol; se conservó el fallo y se corrigió el ensayo antes de repetirlo.

Los ayudantes entregaron planificador/guardias, selección y regresiones de menú/cancelación, auditoría de seguridad y harness nativo. Integración, compilación, BDS y publicación corresponden al coordinador. **No probado en cliente:** selección real junto a Player/chunks, aspecto del terreno recortado, cámara/fluidez móvil, contenedores de otros addons y partidos simultáneos. Muerte/respawn e inventario de Player siguen pendientes. No se atribuye ninguna confirmación [ind] [multi] [PC] [móvil] ni se marca Hecho.

Entrega: SHA-256 `a39607da7b1184a0c8d819d2a01df05d9306728aede139f4c6534b01edba040b`; 85 archivos/34 JSON idénticos entre compilado, paquete, BDS aislado final e instalación compartida. Los 365 archivos instalados de Sports 1.10.50 y server.properties conservan sus huellas; paquetes 0.1.0–0.1.5 y arte R3 intactos. Respaldo previo guardado, TCP 19132 abierto por BDS y carga de ambos packs comprobados. [Paridad y respaldo](evidencias/0.1.6/entrega_verificada.json). No se inició ningún impacto en el servidor compartido para verificar esta entrega.

[Diseño](docs/disenos/diseno_terreno_libre_0_1_6.md), [guion humano único](docs/pruebas/PRUEBA_TERRENO_LIBRE_0_1_6.md), [evidencia](evidencias/0.1.6/README.md).




## 1 de diciembre de 2026 · cámara global e impacto letal 0.1.4

**Estado: Por validar; paquete 0.1.4 instalado.** Autorización expresa del usuario: caída más alta, cámara automática sin sesión y más fluida, audio más lejano/atenuado, empuje/daño visibles e impacto aun con ocupantes. Confirmó **daño letal según distancia en esta actualización** y cámara global en **Overworld sin límite de distancia**; Nether/End solo aviso. Estas instrucciones sustituyen la sesión manual de P3 y el bloqueo del golpe propio; no autorizan gamerules globales ni cambian Sports.

Se revisó `evidencias/feedbcak camara.mp4` (41,533 s, 1920×1080/60 fps), contacto general guardado en `evidencias/revision_feedback_camara/`. Se observa regreso de cámara desde aproximadamente 30 s en 0.1.3; la fluidez es la mejora solicitada. No se asigna validación global, FPS perceptivo ni etiquetas de dispositivo no aportadas.

Implementado en 0.1.4: hasta +120 bloques, contacto a 3 s, cámara global interpolada por segmentos y sin formulario de permiso, sonido atenuado a 160, caída con ocupantes, traslado sin recrear ítems, empuje radial y daño 40×(1−distancia/24)² dentro de 24 bloques y límites verticales. Mitigación y modos de juego nativos. La custodia prepara solo el golpe propio con registro durable y banderas verificadas en inventario/equipo; restaura flags/lore sin copiar objetos. Cursor, maldiciones inciertas, lore lleno y recuperación pendiente se rechazan por jugador con aviso, sin cancelar la caída. PvP regional permanece bloqueado.

Trabajo en equipo: el otro Codex auditó e implementó custodia y once regresiones; un tercer agente implementó presentación y revisó impacto, añadiendo siete regresiones. Se corrigieron autorización accidental por fuente ausente, falsa ausencia de ocupantes en consulta saturada, protección indefinida por marca de cámara fallida y caída secundaria tras empuje. No se concluyó validación humana a partir de esa revisión.

[Diseño](docs/disenos/diseno_impacto_global_0_1_4.md), [lote humano único](docs/pruebas/PRUEBA_IMPACTO_0_1_4.md), [evidencias e intentos](evidencias/0.1.4/README.md). Suite integrada: 61/61. Doce escenarios BDS completados en el mismo compilado final: siete de regresión anterior y cinco V3 (altura/cancelación, criatura+objeto debajo, espera ante salida bloqueada, reanudación y reinicio durante relevo). Sonda adicional en ranuras nativas de cofre: confirma flags/lore y fuente síncrona de daño en criatura; no acredita armadura o muerte de jugador. **Entrega cerrada:** publicada e instalada automáticamente a las 22:42 junto a Sports 1.10.49, con respaldo y TCP 19132 abiertos por Bedrock. SHA `26fce3b8d10dd79f14de2e2c5d34984c7c5a7c028eae78a238116a1e49a7c85b`. 79 archivos / 34 JSON idénticos entre compilado, archivo, copia aislada final e instalación. Paquetes 0.1.0–0.1.3 y arte R3 conservados. [Paridad](evidencias/0.1.4/entrega_verificada.json). El preset fallido no se publicó; los ajustes del guion y límites de la sonda se conservan en evidencia. No se inició un impacto ni se cambiaron modos de juego o pertenencias de jugadores en el servidor compartido para esta verificación. No se marca ningún hito Hecho. La conservación nativa de un jugador real sigue pendiente de su prueba en cliente.

## 1 de diciembre de 2026 · Feedback v2 y corrección visual 0.1.3

**Estado: Por validar.** Alcance autorizado: estela, explosión final, transición entidad/bloques, regreso de cámara y botones innecesarios. Terreno continúa aplazado; Presentación V2 ON aprobada, con V1 e interruptores conservados en Desarrollo. [Diseño](docs/disenos/diseno_correccion_visual_0_1_3.md), [revisión humana corta](docs/pruebas/PRUEBA_VISUAL_0_1_3.md), [auditoría del otro Codex](evidencias/revision_feedback_v2/auditoria_ayudante.md).

Fuente: Feedback v2.mp4 (`Feedback v2.mp4`, original no disponible en la carpeta actual), 114,717 s. El vídeo muestra 0.1.2; no se vuelve a certificar dispositivo/versión de cliente ni se asignan etiquetas no aportadas. Observación de fotogramas: cuerpo cae y cámara lo sigue; partículas de impacto visibles sobre 97,5 s; la vista sigue elevada y fija a 104 y 110 s aunque el jugador se mueve. **Falla** el retorno observado. Falta de estela y explosión final son incidencias reportadas por el usuario; la debilidad de audio no se deduce de capturas ni se afirma una escucha que no se hizo. La transición es una mejora solicitada, sin aceptación final.

Implementado: devolución en ticks separados con reintentos acotados y salida personal `/warland_venue:camara`; estela de humo/chispas emitida desde la raíz móvil; impacto R3 reforzado con sonido vanilla sin explosión destructiva; disolución entera 0–10 tras confirmar las 558 celdas; cobertura de partículas; menú principal contextual y Ensayo en Desarrollo. Las acciones de cancelar/recuperar rechazan formularios de un evento anterior. Avisos exactos y límites en el guion corto. R3 fuente, reglas de terreno, daño, inventario y alcance PvP no cambian.

**Comprobaciones automáticas:** 38/38 pruebas. La regresión previa de cámara falló con la implementación anterior (32/33), conservada como evidencia. Siete escenarios BDS 1.26.62.1 sin cliente pasan junto a copia Sports 1.10.48: trayectoria, cancelación en construcción, ciclo completo, cancelación durante disolución, rechazo de cofre, V1 y reinicio durante disolución. No equivalen a validación visual, auditiva, móvil o de un partido conjunto. [Evidencias](evidencias/0.1.3/README.md).

Incidencias del ensayo conservadas: BDS rechazó el `default` de una propiedad float; se corrigió a int 0–10 antes de publicar. El segundo intento consultó estado antes de terminar una recuperación; se corrigió el sondeo del guion. El tercer ensayo completó los siete casos. No se ocultaron esos fallos ni se instaló el candidato fallido en el servidor compartido.

**Cierre de entrega:** 0.1.3 publicada e instalada automáticamente a las 22:08 del 01/12, junto a Sports 1.10.49. SHA-256 `82a6b7476db07286a347ff959004906c32193e5b95e0db680eb411de9b52071a`. Respaldo previo y TCP 19132 abierto por Bedrock comprobados; 72 archivos / 33 JSON idénticos entre compilado, paquete, copia aislada e instalación. Paquetes 0.1.0/0.1.1/0.1.2 y fuentes R3 intactos. [Paridad](evidencias/0.1.3/entrega_verificada.json), [arranque compartido](evidencias/0.1.3/servidor_compartido.log). No se inició un meteorito ni se cambiaron ajustes del mundo compartido desde esta verificación. Observación posterior del servidor (22:08:44): un intento manual rechazó la parcela actual con el texto exacto `No se puede crear el cráter: el terreno no es seguro. No se ha modificado ningún bloque. (minecraft:air; -6,-2,-3 respecto al centro)`. Consulta de 22:08:51: sin evento activo, V2/cámara/evento/excavación/empuje ON (clave real `knockback`), reducido OFF, centro 247,130,356. No se alteró esa parcela; para observar la caída hace falta otra zona sólida autorizada o acondicionar la existente. Este rechazo observado no valida la presentación ni añade un lote humano.

Revisión humana siguiente: **un vídeo de caída, sonido, relevo y retorno**, sin repetir el lote completo de minado/inventario. Todos los resultados humanos de 0.1.3 permanecen **No probado**. No se marca ningún hito Hecho.

## 1 de diciembre de 2026 · resultados del usuario y corrección de presentación 0.1.2

**Estado: Por validar. Terreno pospuesto por instrucción expresa: «Primero arregla la presentación; terreno después».** Usuario eligió Presentación V2 **ON** para el nuevo lote; ruta anterior disponible en Desarrollo. No se cambian sus otros ajustes guardados. R3, muestras nativas, daño de laboratorio y puerta de PvP/producción se conservan. [Diseño de la corrección](docs/disenos/diseno_correccion_presentacion_0_1_2.md), [guion único nuevo](docs/pruebas/PRUEBA_PRESENTACION_0_1_2.md), [auditoría del ayudante](evidencias/revision_pruebas_2026_12_01/auditoria_ayudante.md).

Fuente humana sin reescribir: tabla y «Feedback escrito» al final de [PRUEBA_METEORITO_0_1_0.md](docs/pruebas/PRUEBA_METEORITO_0_1_0.md). Fecha declarada 01/12/2026, PC 1.26.65; el caso 17 añade móvil, versión/modelo sin indicar. Los vídeos muestran Venue 0.1.1. Se revisaron contactos de los tres vídeos; no se midió FPS ni se atribuyó el silencio a partir de la pista de audio. No se asigna [multi] por el mero título A+B del guion.

| Caso | Estado exacto aportado y alcance del relato |
|---|---|
| 1 | **Pasa [PC]**: abre menú, valores apagados, inicio devuelve M01. Corrige el reporte anterior de permisos. |
| 2–3 | Tabla **Pasa [PC]**; relato rechaza el criterio de terreno y describe C01 por una amapola. Solo demuestra ese rechazo, no todos los materiales enumerados en el guion. Terreno solicitado para fase posterior. |
| 4 | Tabla **Rechazo conservador [PC]**; relato describe defecto visual: cuerpo flotante, cámara ausente, excavación tardía; partículas presentes y M02/M03. Se registra incidencia de presentación, sin sustituir su casilla. |
| 5–8 | **Pasa [PC]** según usuario: dos salidas, sello/avisos M05/M06, herramientas, extracción y limpieza. No convierte el conjunto del hito en Hecho. |
| 9 | **Pasa [PC]** indicado; relato «Pasa correctamente». Participantes reales y detalle de entidades sin precisar. |
| 10 | Tabla **No probado**; relato «Todo funciona correctamente» en conflicto/conservar/continuar. Discrepancia pendiente; no sobreescribir resultado. |
| 11 | Tabla **Rechazo conservador** y **No probado** simultáneos. Relato [PC]: cámara y sonido ausentes aun con permiso. Vídeo de permisos: observador a 59,414 bloques frente a radio 30. Vídeo Sports muestra menús/elección de equipo e impacto desde fuera del radio; no acredita partido completo ni reloj/compatibilidad total. |
| 12 | **Rechazo conservador [PC]**; sin empuje observado; entrar durante el cuerpo flotante provoca C02. La exclusión de ocupantes continúa en 0.1.2; se añade motivo de omisión del empuje. No afirmar que se corrigió su magnitud. |
| 13 | Tabla **Pasa [PC]**; relato prueba desconexión/reentrada y sello 95→42 s. **Reinicio del servidor por el usuario: No probado**; no equivale a desconexión. |
| 14 | Tabla **Rechazo conservador [PC]**: `/kill` anuncia muerte pero no muere dentro del evento; fuera caen pertenencias. La cancelación del daño del laboratorio altera el ensayo; no demuestra conservación regional. |
| 15 | Tabla **No probado**; relato [PC]: protección contra mobs/daño con evento, tótem sin activarse y muerte real fuera/sin evento conservando muestras. Subcasos de contenedores, transferencia, etc. pendientes. |
| 16 | Tabla **No probado**; relato [PC]: quitar protección a la muestra sostenida hace que esa caiga; las otras se conservan. Comportamiento parcial reportado, no validación completa de 0A. |
| 17 | Tabla **No probado**; relato [móvil]: cámara entra pero queda fija, cuerpo flotante, limpieza equivalente y sin bajones observados. Comandos a veces sin respuesta también en PC. No es medida de FPS ni aprobación visual. |

El usuario cita claves de avisos; faltan en algunos casos el texto completo, coordenadas, entidades cercanas y dispositivo móvil. No se reconstruyen textos como si hubieran sido transcritos por él. El nuevo guion pide esos datos en un único registro por caso.

**Corrección implementada:** raíz física según R3 y frame corporal sincronizado, cámara que sigue el cuerpo, audio original de la maqueta empaquetado, apertura de superficie al principio y polvo finito durante relevo. Guardado/recuperación conservadores y plan final de 558 celdas sin cambios. Acuses de órdenes y reintentos limitados de formulario ocupado. Caso adicional del ayudante corregido: retomar después de F80 también fuerza la pose final; mensajes de distancia recomiendan 15–30 por la caja de exclusión.

**Pasa automático, no validación de cliente:** 32 pruebas (22 previas + diez nuevas); build y enlaces de recursos. BDS aislado 1.26.62.1 con Sports 1.10.48: posición aérea y asiento mediante selectores de entidad real, cancelación durante construcción, núcleo/apertura/limpieza, rechazo de cofre, ruta V1 y reinicio durante construcción V2. Seis escenarios, sin errores inesperados; `testfor` sin objetivos emite `ERROR` deliberadamente al acreditar retirada. El primer intento del guion automático lo trató incorrectamente como fallo; se corrigió el filtro del ensayo, no el addon. [Resultados y límites](evidencias/0.1.2/README.md).

Presentación corregida, audio, formularios reales, convivencia durante partido y rendimiento móvil permanecen **No probado por el usuario en 0.1.2**. Nada se marca Hecho. Identidad/instalación final de la entrega se recoge en [HISTORIAL_VERSIONES.md](HISTORIAL_VERSIONES.md).

**Entrega e instalación terminadas:** `.mcaddon` 0.1.2, SHA-256 `d914937dfa6358b61bea8d5979a995679177a3ffef0714146dca38782c40d82f`. El actualizador guardó/reinició con respaldo `integracion_servidor/respaldos/20261201_211603_890510117/`; a las **21:16:04** abrió TCP 19132 y cargó Sports **1.10.49** junto a Venue **0.1.2**; a las 21:16:06 apareció el aviso de laboratorio. Sin errores de scripts registrados en ese arranque. Los **68 archivos** coinciden byte a byte entre compilado, paquete, copia aislada final e instalación compartida. 0.1.0 y 0.1.1 conservan sus hashes. [Verificación](evidencias/0.1.2/entrega_verificada.json), [bitácora](evidencias/0.1.2/servidor_compartido.log). Esto acredita disponibilidad de servidor, no entrada ni prueba del usuario en esta versión.

## 30 de noviembre de 2026 · conexión tras actualizar 0.1.1

**Reporte del usuario: Falla**, «No me deja entrar al server». Texto exacto de pantalla y dispositivo no aportados. Se encontró el supervisor activo pero sin BDS durante la espera de recuperación: a las 20:42:44 había detenido el proceso porque no abrió TCP 19132. El mensaje previo de scripts cargados no acreditaba disponibilidad de red.

**Recuperación observada:** el reintento abrió TCP 19132 a las 20:43:55; el usuario conectó a las 20:44:49 y apareció en el mundo a las 20:44:54. Listener confirmado por `ss`, propiedad del proceso BDS. [Evidencia](evidencias/0.1.1/incidencia_conexion.log). No se cambian dirección, puerto, cuenta, mundo, packs ni versiones. La ausencia de listener está demostrada; un estado TCP residual tras el cierre es hipótesis, no causa demostrada.

Preparada comprobación previa de bind y aviso de disponibilidad del lanzador. Ocho pruebas nuevas más seis de despliegue: **Pasa automático, 14/14**. La mejora **se activa al próximo arranque del servicio**; el supervisor existente sigue con su código cargado para no volver a expulsar al usuario conectado. No se ejecutó otro reinicio después de observar su entrada. [Estado exacto](evidencias/0.1.1/correccion_arranque.json). Venue conserva su 0.1.1 inmutable.

Entrada del jugador observada en servidor; apertura del menú, mecánicas y estabilidad desde cliente siguen pendientes de resultado del usuario. No se añaden confirmaciones [PC]/[móvil]/[ind]/[multi] ni estados Hecho por estos registros.

## 30 de noviembre de 2026 · 0.1.1, acceso al menú

**Estado: corrección Por validar por el usuario.** Resultado reportado de 0.1.0: **Falla** al abrir el menú como operador. Mensaje literal del usuario: «Me dice qu no tengo persmisos para usar el menu :V». No aportó texto exacto de pantalla, dispositivo ni lo que había cerca: pendientes, sin etiquetas [ind]/[multi]/[PC]/[móvil].

La cuenta consta como operador en el servidor. El registro de comandos exigía `Admin` y el guard del menú/avisos comparaba con `2`. Se centraliza en `GameDirectors`, se admite jugador operador/consola y se rechazan bloques/NPC; se vuelve a comprobar permiso al ejecutar el trabajo diferido y al responder formularios. No se elevan permisos de cuentas ni se modifican Sports o sus documentos. La política de acceso previa no era el comportamiento previsto: esta corrección no introduce una modalidad nueva de evento.

**Pasa automático:** compilación, 24 JSON/58 archivos, 22 pruebas (15 previas y siete regresiones de permisos con el registro real y dobles del motor). Prueba BDS aislada junto a Sports: carga 0.1.1 y orden `estado` desde consola sin errores. No se ha abierto el formulario con un jugador real durante estas comprobaciones. [Evidencia y reprueba mínima](evidencias/0.1.1/README.md).

Paquete independiente e inmutable [0.1.1](paquetes/warland_venue_0.1.1.mcaddon), SHA-256 `3090554ec713826ba7cc810e80fc0b8d3e74376a1dadc6b2be3d0bda58e4b83b`. 0.1.0 conservado. Actualización automática observada: detectó cambios a las 20:41:12, guardó/respaldó/reinició a las 20:41:14 y cargó Venue 0.1.1 junto a Sports 1.10.48 a las 20:41:16, sin errores registrados. Los 58 archivos publicados coinciden con compilado e instalación. [Log](evidencias/0.1.1/servidor_compartido.log). Permanecen pendientes todas las validaciones de mecánicas, inventario, PvP y móvil del lote; no se marca nada como Hecho.

## 30 de noviembre de 2026 · 0.1.0, integración y servidor compartido

**Estado exacto: candidato de laboratorio Por validar. Hito 0A En desarrollo; PvP/producción Por hacer y bloqueados por conservación regional del inventario.** El usuario aprueba visualmente R3 («Ya esta super bien…») y autoriza integrarla con sus mecánicas. Después pide añadir Venue al servidor de pruebas junto a Sports y actualizarlo automáticamente. No se modifica el documento de aprobaciones ni el addon/documentación de Sports o Garra; la excepción posterior comprende el lanzador y las listas de packs del servidor compartido.

Entregado [warland_venue_0.1.0.mcaddon](paquetes/warland_venue_0.1.0.mcaddon), SHA-256 `791bd74c5106053e5101f80e35ad2e778b558d559454846cb3070eac09102411`. Dos packs propios con UUID estables; fuentes, compilado, archivo publicado y copia instalada coinciden byte a byte en sus 57 archivos. [Identidad](HISTORIAL_VERSIONES.md), [plan](PLAN_DESARROLLO.md), [guion único](docs/pruebas/PRUEBA_METEORITO_0_1_0.md) y [evidencias](evidencias/0.1.0/README.md).

Implementados registro de eventos manual, journal fragmentado con confirmación, parcela/exclusiones, inspección conservadora, caída R3, cráter escalonado con dos salidas, relevo a bloques, 24 núcleos, herramientas, sello, plazos absolutos, retirada/recuperación y menús separados. Sonido y partículas enlazados; cámara por sesión individual y empuje opcionales. Evento, reducido, excavación, cámara, empuje y diagnóstico OFF inicialmente. Diagnóstico optativo registra cambios de fase. El modo reducido usa 10 s de sello y 60 s de evento; normal 3/30 minutos desde estructura confirmada. El laboratorio bloquea daño a jugadores dentro del ámbito; no activa combate ni cambia gamerules.

El ensayo 0A entrega solo cuatro muestras nuevas, con `keepOnDeath` y un control sin protección. No respalda/restaura inventarios de jugadores, no marca pertenencias reales y no da por resuelto P1. No se implementan equipo, programación semanal, búsqueda aleatoria de producción o cuota semanal en este paquete intermedio.

**Comprobaciones automáticas: Pasa.** Compilación estricta y enlaces de recursos; 15 pruebas puras; seis pruebas de despliegue. BDS Linux 1.26.62.1, sin jugadores en parcela local 0,220,0 sobre plataforma de tierra: ciclo completo, núcleo abierto y cierre conservando cráter. Textos observados: `[Venue] Comprobando la parcela. Sal del área central de 10 bloques.`, `Limpieza terminada. El cráter permanece en el terreno.` y `Sin evento activo.`. Son registros de servidor, no etiquetas [PC]/[móvil].

Ensayo con Sports 1.10.48 + Venue: cofre a 0,219,0 rechazado sin alterarlo; cancelación al empezar construcción recuperó tierra; apagado durante sello y reinicio después de 62 s llevó a limpieza sin caída ni reapertura. Mensaje observado: `[Venue] Cancelación terminada. Terreno previo recuperado en las celdas propias.`. El aviso del cofre incluye `No se puede crear el cráter: el terreno no es seguro. No se ha modificado ningún bloque. (minecraft:chest; 0,-1,0 respecto al centro)`. [Logs y límites](evidencias/0.1.0/README.md).

Fallos intermedios corregidos antes de publicar: `minecraft:movable` necesitaba formato 1.21.100; la copia aislada omitía bibliotecas nativas de la distribución (`Module [@minecraft/server] is unrecognized`). Al incluir `server_library`/`server_ui_library` arrancó sin cambiar la API. Una inferencia de tipos al centralizar textos se corrigió y volvió a pasar compilación. No se atribuyen esos fallos a Sports ni se ocultan como pruebas finales aprobadas por el usuario.

**Servidor compartido:** guardado y reiniciado correctamente; copia previa del mundo en `integracion_servidor/respaldos/20261130_203012_434919848/`. A las 20:30:13 cargó Sports 1.10.48 y Venue 0.1.0; a las 20:30:14 emitió `[Venue] 0.1.0 laboratorio cargado. Administración: /warland_venue:menu`. Sin errores de scripts en el intervalo registrado. [Log](evidencias/0.1.0/servidor_compartido.log). Actualizador observa nuevas entregas inmutables y SHA de Venue, conserva listas ajenas, guarda, respalda y reinicia tras 15 s sin cambios. No se instala código de trabajo parcial al guardar fuentes de Venue.

**No probado / pendiente del usuario:** apariencia y transición real, partículas/audio/cámara, minado/drop/encantamientos desde un cliente, seguridad de empuje, muerte/inventario/tótems/contenedores, conflictos durante juego, partido simultáneo, Garra y rendimiento móvil. No se marca nada como Hecho ni se asignan [ind], [multi], [PC] o [móvil]. El [guion](docs/pruebas/PRUEBA_METEORITO_0_1_0.md) contiene 17 casos con participantes, dependencias, avisos exactos y casillas iniciales No probado. La aceptación visual de R3 no se reinterpreta como validación de sus mecánicas.

## 30 de noviembre de 2026 · revisión visual 03 y propuesta de cráter

**Estado del tramo artístico: Por validar por el usuario. Excavación y empuje en el addon: Por hacer.** Leído el [feedback visual 02](docs/feedback/feedback_visual_meteorito_02.md). El usuario aprueba y congela las texturas de corteza/núcleo y su jerarquía; cambia P4 expresamente a cráter real controlado, con retirada de meteorito/decoración y conservación del hueco al finalizar. No se modifica su archivo de decisiones.

Caída desde un anclaje a 48 bloques, alta velocidad inicial y contacto a **1,6 s / F32 a 20 fps**. Estela ampliada, flash blanco/violeta, humo, escombros y onda de impacto. Asiento visual a −6 bloques, estabilizado a 2,1 s. Geometría base y PNG aprobados conservados; fuente R2 archivada en `models_src/meteorito/revisiones/revision_02/`.

Entregados [presentación R3](previews/meteorito/revision_03/index.html), [descenso completo](previews/meteorito/revision_03/caida_efectos.mp4), [detalle del impacto](previews/meteorito/revision_03/impacto_efectos.mp4) y [fotogramas](previews/meteorito/revision_03/poses_caida.png). Modelo/poses reales, partículas aproximadas y terreno de maqueta de radio 6,5; el hueco instantáneo no demuestra excavación del mundo. Audio sintetizado original y provisional, sincronizado al contacto; no son muestras vanilla.

Redactada [propuesta técnica de cráter, empuje y recuperación](docs/disenos/diseno_crater_controlado_revision_03.md), con APIs oficiales y firmas exactas de `@minecraft/server@2.6.0`, registro persistente, presupuesto global, conflictos, salidas, exclusión de jugadores/objetos del volumen y prueba por lote. **Límite identificado:** piedra/troncos no demuestran origen natural; se exigen parcelas salvajes autorizadas y exclusiones. El empuje nativo por sí solo no garantiza ausencia de daño; protección y recuperación quedan propuestas para ensayo. Actualizado el diseño principal para no conservar P4 antiguo como regla vigente.

**Comprobación local automática: Pasa** en los gates ejecutados, con 0 errores y 0 advertencias. Animaciones a 60 Hz y suelo de referencia −96 unidades por el asiento en cráter; tolerancia 1,5 unidades, mínimo de pose a 1,8 s de −97,129. Texturas/árbol/geometría congelados coincidentes; exportaciones de 106 cubos, siete huesos y siete efectos enlazados. Vídeos H.264/AAC a 20 fps: 80 fotogramas/4 s y 60 fotogramas/3 s. [Informe local](models_src/meteorito/exports/comprobacion_local.json), [huellas](models_src/meteorito/exports/huellas_recursos.json) y [codificación](previews/meteorito/revision_03/comprobacion_videos.json).

**No probado:** ejecución de partículas/audio/cámara en Bedrock, excavación, relevo a bloques minables, empuje/protección, inventario, recuperación, limpieza, compatibilidad y rendimiento móvil. No hay BP/RP desplegables ni `.mcaddon`; no se modifica Sports/Garra. No se marca nada como Hecho ni se asignan confirmaciones [PC], [móvil], [ind] o [multi].

**Pendiente:** aceptación visual o ajustes de R3 antes de implementar el resto. Las comprobaciones locales no sustituyen esa aceptación ni la validación en juego.

## 30 de noviembre de 2026 · revisión visual 02 y vídeo de referencia

**Estado del tramo: Por validar visualmente por el usuario.** El [feedback de revisión 01](docs/feedback/feedback_visual_meteorito_01.md) aprueba estructura y paleta, y solicita aceleración, golpe/asentamiento, jerarquía corteza/núcleo y partículas. Se inspeccionó el vídeo nuevo por fotogramas cada 0,25 s; [lectura de referencia y discrepancias](previews/meteorito/revision_02/analisis_referencia/lectura.md). Sus cambios de escala y el terreno destruido no sustituyen los valores aprobados.

Aplicados los ajustes al proyecto editable: caída ease-in de 6 s, contacto a 4,6 s, compresión Y del 5,5 %, cabeceo de 1,5° y reposo a 5,1 s. Corteza apagada y núcleo emisivo en dos zonas hundidas, con el mismo contorno exterior y 106 cubos. Muestras de bloques rock/core de 16×16. Humo, chispas y anillo de polvo/destellos enlazados a las pistas de efectos. No se implementan todavía sonido ni sustitución por bloques sólidos.

Entregados [presentación](previews/meteorito/revision_02/index.html), [poses 0–6 s](previews/meteorito/revision_02/poses_caida.png), [comparativa de materiales](previews/meteorito/revision_02/comparativa_bloques.png), vídeos con/sin efectos y detalle del asentamiento. La vista con partículas es una simulación local explícitamente rotulada; lee los recursos exportados, pero no ejecuta Bedrock. Fuentes y recursos de revisión 01 conservados en `models_src/meteorito/revisiones/revision_01/`.

**Comprobación local automática: Pasa** en los gates ejecutados, sin errores ni advertencias. Animaciones a 60 Hz; tolerancia de hundimiento visual de 1,5 unidades por el ajuste solicitado, mínimo muestreado −1,129 unidades (−0,071 bloques). Texturas incrustadas coincidentes, 106 cubos exportados, siete huesos, locators y partículas resueltos. [Informe](models_src/meteorito/revisiones/revision_02/exports/comprobacion_local.json) y [ficha de recursos](models_src/meteorito/revisiones/revision_02/README.md). Comprobaciones locales no equivalen a validación del usuario.

**No probado:** comportamiento real de emisión/partículas, cámara, audio, relevo a terreno, minado, inventario, compatibilidad de ejecución y rendimiento móvil. No se crean BP/RP desplegables ni paquete `.mcaddon`; no se modifica Sports o Garra. No se marca nada como Hecho ni se asignan etiquetas [PC], [móvil], [ind] o [multi].

**Pendiente:** aceptación visual o nuevos ajustes del usuario antes de continuar con el addon.

## 30 de noviembre de 2026 · modelo y animación, revisión visual 01

**Estado del tramo: Por validar visualmente por el usuario.** Leídas las [aprobaciones P1–P5](docs/decisiones/aprobaciones_p1_p5.md) y las dos referencias de `referencias/`. La instrucción posterior pide modelar y animar primero, mostrar el resultado y esperar su aceptación antes de continuar con el addon.

Creado [modelo editable](models_src/meteorito/meteorito_astral.bbmodel), atlas propio de 512×512 y exportaciones artísticas de geometría, tres animaciones y tres efectos de partículas. 106 cubos, 5 huesos y 3 locators; volumen aproximado de 9 bloques con salientes. [Ficha de recursos](models_src/meteorito/README.md) y [presentación con vistas y vídeos](previews/meteorito/revision_01/index.html).

**Comprobación automática local: Pasa** en los gates ejecutados de estructura/volumen y animaciones a 30 Hz; 0 errores y 0 advertencias. Textura incrustada idéntica al PNG externo, 106 cubos exportados y referencias de partículas resueltas. Esto no valida el addon ni recibe etiquetas [PC]/[móvil]. [Informe](models_src/meteorito/exports/comprobacion_local.json).

Se revisaron seis ángulos, poses inicial/intermedia/contacto/reposo y la secuencia renderizada. El exportador MCP omite pistas de efectos y calcula límites visibles solo en reposo: se completaron esos recursos desde la fuente mediante el script artístico documentado. El motor de render no representa los locators ni las partículas; los vídeos muestran únicamente geometría y movimiento. El directorio temporal del MCP agotó su cuota; se trasladó únicamente su caché de esta sesión al disco de usuario para poder producir las vistas.

**No probado:** partículas en Bedrock, emisión de luz, integración de animaciones con entidad/cámara, colisión, terreno minable, comportamiento en móvil, inventario y compatibilidad de ejecución con los otros addons. No hay lógica del evento, manifiestos, BP/RP desplegable ni `.mcaddon`. No se modifica Sports, Garra ni los documentos de decisiones aportados por el usuario. No se marca nada como Hecho.

**Siguiente paso pendiente del usuario:** revisar forma, textura, paleta y movimiento. Se espera su aceptación visual o ajustes antes de pasar al resto del desarrollo.

Cierre: enlaces locales, archivos JSON y huellas de recursos sin errores; GIF de 96 fotogramas y vídeos MP4 generados. El lanzamiento automático de Blockbench de escritorio falló con código 1; se entregan las previsualizaciones y el proyecto editable, sin afirmar una revisión de su interfaz.

## 30 de noviembre de 2026 · diseño de Impacto Astral

**Estado del tramo:** ficha de diseño redactada y entregada para revisión. **Implementación: Por hacer.** No hay versión de addon ni paquete de Venue. No hay confirmaciones [ind], [multi], [PC] o [móvil] del evento.

### Entradas

- [Propuesta visual y primeras respuestas](docs/decisiones/propuesta_inicial.md).
- [Especificación de decisiones aportada después](<docs/decisiones/respuestas_del_usuario.md>).
- [Referencia GIF](<referencias/meteorito referencia>).
- Método y documentación de Sports, consultados en solo lectura; skill `warland-eventos` y sus referencias.

### Trabajo realizado

Creado [diseno_addon_meteorito.md](diseno_addon_meteorito.md), con ficha de evento y mineral, dirección visual para Blockbench, matriz de viabilidad, marco mínimo, seguridad y recuperación, hitos, modo reducido, 20 casos del guion y catálogo de avisos. El diseño distingue decisiones aportadas, propuestas adicionales y comportamiento por confirmar.

Revisadas APIs oficiales y tipos locales. Se identificaron como cuestiones técnicas principales la conservación local del inventario, el alcance del PvP y la exclusión de participantes de Sports de la cámara. Las fuentes y sus límites figuran en la ficha. Comprobada por descubrimiento la disponibilidad de herramientas MCP de Blockbench; no se crearon ni exportaron modelos.

### Comprobaciones y límites

Revisión de enlaces locales mediante `tools/check_docs.py` del proyecto Sports, ejecutado sin modificar sus archivos ni generar informes en ese árbol. Resultado documental: sin errores en la comprobación final. Los enlaces web citados se consultaron durante la investigación; el verificador local no los comprueba.

No se compiló Venue, no se ejecutaron suites de juego ni se inició Bedrock para este evento. No se generaron código, modelos, texturas o `.mcaddon`, ni se modificaron los documentos aportados por el usuario. Las casillas del guion siguen sin resultados. La compatibilidad de los clientes indicada en la especificación es información del usuario, no una prueba realizada en este tramo.

### Pendiente

Revisión y aprobación de la ficha según la ETAPA 1 inicial. Las decisiones P1–P5 reúnen la alternativa si falla la conservación nativa, política exterior de PvP, elegibilidad de cámara, dimensiones/economía/reloj propuestos y valores iniciales de desarrollo. La muerte real con inventario conservado sigue siendo el requisito vigente; no se ha sustituido por derrota simulada.

No se modifican estados ni versiones de Sports y no se marca ninguna función de Venue como validada o Hecho.


## 01/12/2026 · 0.1.5 en preparación: V3 oficial y terreno adaptable

Reporte humano sobre 0.1.4: el meteorito «está bien», pero entidad tardía, TP del jugador y ausencia de muerte en Supervivencia. Dispositivo, equipo/efectos y avisos literales no aportados en este mensaje. Los logs registran tres golpes `aplicado=false`, a 8,1/9,6/17,6 bloques (17,57/14,46/2,84 puntos), sin fallo previo de custodia; dificultad Pacífico. No se atribuye validación de muerte ni inventario.

Autorizaciones actuales: quitar controles V2/V3 y hacer V3 oficial; empuje físico sin TP del jugador; adaptar relieve; incluir agua profunda y lava; terreno adaptable ON en este lote, con respaldo plano separado. La postergación anterior del terreno queda sustituida. Sports y sus documentos no se modifican.

Implementado en candidato: precarga visual y cámara elevada, golpe ambiental sin atribución a mob, impulso directo y hasta tres pulsos acotados, ningún TP del jugador, plan por relieve con apoyos/rampas y transacción de líquidos sobre lecho. Compilación 82 archivos/34 JSON; 97 pruebas automáticas pasan. **Estado de este tramo: En desarrollo; falta ejecutar escenarios BDS y publicar paquete sincronizado.** Ninguna comprobación automática valida cliente o cierra hitos. [Diseño y límites](docs/disenos/diseno_terreno_0_1_5.md), [guion único](docs/pruebas/PRUEBA_TERRENO_0_1_5.md).

### Cierre del tramo 0.1.5 · 23:23

**Por validar.** Publicado e instalado automáticamente a las 23:21: `warland_venue_0.1.5.mcaddon`, SHA-256 `679f4e5706055532a17b43bfc0ba046fa60ba17936b1da285f2952ae441558e7`. 97 pruebas y siete escenarios BDS pasan: piedra, arena, agua profunda, lava, rechazo de cofre sin escritura, cancelación parcial y reinicio durante relevo. Comparación acuática completa mediante copias, normalizando solo estados del mismo líquido. Los tres ajustes previos del harness y sus logs se conservan; no se cuentan como pruebas superadas.

Paridad comprobada de los 82 archivos/34 JSON entre compilado, paquete, copia aislada e instalación compartida; archivo original R3 y cinco paquetes previos idénticos. Sports observado 1.10.50, sin cambios en sus packs ni server.properties durante este despliegue. Puerto TCP 19132 escuchando y carga de scripts de ambos addons confirmada. Respaldo `venue/integracion_servidor/respaldos/20261201_232111_382304829`. [Evidencia final](evidencias/0.1.5/entrega_verificada.json).

V3 oficial y terreno adaptable ON; evento/excavación/cámara/empuje previos conservados. No se inició ningún meteorito ni se dañó a ningún jugador del servidor compartido. Render, sonido percibido, impulso real del Player, muerte/respawn, inventario y convivencia durante partido siguen **No probado en cliente para 0.1.5**. No se asignan etiquetas ni se declara Hecho.

### Revisión posterior de Test colosos · 0.1.157

[Informe de IA, HUD y balance](docs/feedback/retro_colosos_0_1_157.md). El jugador percibe poca dificultad con Protección IV completa. En 1:13 y 2:28 coinciden «FASE II» y «Contraataca ahora · +25 %». El dispositivo y la causa del cierre de cada encuentro quedan por confirmar. Se repitieron 196 pruebas automáticas de combate y se midieron los relojes de fase por separado. Pendiente de aprobación y prueba en cliente. Sin cambios al paquete ni al servidor.
