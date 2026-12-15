# Venue 0.1.8 · cráter según el relieve

Estado: **Por validar; 0.1.8 instalada en el servidor de pruebas**. Alcance autorizado el 02/12/2026: añadir destrucción y cráter adaptado al terreno; el usuario acepta el resto del comportamiento de 0.1.7 y destaca la distancia. Después pide reducir la espera del sondeo aleatorio. Confirmó **Cráter adaptable ON** para este lote, con respaldo sin cráter OFF. No se atribuye aprobación a PvP regional, inventario o nuevos equipos.

## Referencia y alcance

Vídeo (`feedback update.mp4`, original no disponible en la carpeta actual): 62,966733 s, 1920×1080, 120 fps de archivo. [Contacto cada 4 s](../../evidencias/revision_0_1_8/contacto_4s.jpg), [detalle 54–59 s](../../evidencias/revision_0_1_8/detalle_54_59.jpg). Se observa anuncio, caída desde aproximadamente 24 s, vuelta al jugador antes de 36 s y masa entre árboles al acercarse al final. Esto no determina FPS percibido, equipo del jugador ni seguridad de inventario. Aceptación verbal del usuario sobre lo mostrado; sin etiquetas de dispositivo no aportadas.

## Formación

Parámetros del candidato: radio 7, profundidad máxima 3 bloques desde la superficie de cada columna. La depresión sigue altura local; no aplana el entorno ni rellena precipicios. Recorta celdas sin apoyo local, datos conservados, límites del muestreo y bordes de acantilado. Reduce profundidad cuando no puede conservar un recorrido de salida, sin exigir una escalera prefabricada ni rechazar por «peldaños». No sustituye bedrock ni contenedores; protege sus vecinos inmediatos. Vigila soportes de arena/grava.

La masa reutiliza el perfil y los 24 núcleos existentes, replanteados sobre el fondo nuevo. Excavación y cuerpo se unen con **un único destino por celda**: no hay fase de aire temporal seguida de otra escritura de roca en la misma coordenada. El diario siempre conserva el bloque original. Centro puede bajar hasta 3 bloques; todas las celdas siguen dentro del límite relativo de 12 bloques.

Después de confirmar el impacto, limpieza retira recursos propios y deja la destrucción y el cráter. Cancelación o recarga antes de confirmar recuperan las celdas originales. En agua/lava se conserva líquido en la depresión: si el cuerpo sustituyó antiguo suelo, su destino de limpieza puede ser líquido sin confundirlo con el suelo que necesita rollback. Una inundación ajena no se atribuye automáticamente al evento.

## Protección y persistencia

La excavación comprueba cuerpos apoyados sobre el bloque, además de colisiones. No cuenta como apoyo un bloque que se excavará después ni roca futura aún inexistente. Espera localmente si quitar ese apoyo expondría a lava o caída sin suelo comprobado. No teletransporta jugadores ni manipula sus inventarios. Presupuesto compartido: 32 operaciones por tick; si la comprobación consume el resto, continúa en otro tick sin avanzar el cursor de esa celda.

`adaptiveCrater` opcional por ajuste/evento: ON aprobado para nuevos eventos; ausente en eventos guardados significa conservar su variante. No recalcula centros ni celdas persistidas. `cleanupTarget` opcional admite únicamente líquido para retirar una celda de meteorito nueva; rollback sigue usando `before`. Ruta superficial 0.1.7 disponible con Cráter adaptable OFF; respaldo plano existente disponible con Terreno adaptable OFF.

## Espera de preparación

Hecho del código anterior: 20×20×27 = 10.800 lecturas de sondeo, hasta 32 por tick, aproximadamente 16,9 s a 20 TPS sin contar carga/ancla. Se reduce la muestra al disco de impacto y el halo necesario, manteniendo toda la altura inspeccionada y las guardias antes de escribir. Cálculo de la entrega: 196 columnas × 27 = 5.292 lecturas, 166 ticks ≈8,3 s; **estimación nominal**. Implementación y pruebas confirman 5.292 lecturas. Una medición BDS de pendiente dio 17,229→8,467 s (−50,86%) entre survey/ready; el registro anterior corresponde al candidato 0.1.7 previo a corregir hojas. No es una comparación estadística ni una garantía de espera en cliente. [Registro](../../evidencias/0.1.8/comparacion_sondeo.json). No se aumenta el límite por tick ni se omiten contenedores dentro de la huella/halo.

La carga temporal tiene un coste separado y variable. La API devuelve la promesa de `createTickingArea` cuando los chunks están cargados y activos; se sigue esperando esa confirmación, sin demoras fijas nuevas. [Documentación oficial](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/tickingareamanager?view=minecraft-bedrock-stable). Las lecturas de bloques pueden fallar fuera de zonas cargadas; se mantienen las comprobaciones. [Dimension](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable). Se contrasta con los tipos fijados 2.6.0; no se adopta API beta.

## Entrega y comprobación

Esfuerzo medio. Candidato jugable completo: cráter/limpieza/rollback, interruptor ON y muestreo acotado. R3, trayectoria, cámara, audio, daño, distancia aleatoria 128–256 y número de núcleos conservan alcance previo.

Comprobación final: **210 pruebas pasan**, incluyendo persistencia antigua y equivalencia entre muestreo completo y reducido. **Siete escenarios BDS pasan** en el compilado final: pendiente, acantilado, agua, lava, cofre dentro del anillo de excavación, cancelación parcial y reinicio con lecho excavado. [Alcance y resultados](../../evidencias/0.1.8/README.md).

Instalada automáticamente el 02/12 a las 01:43, con respaldo y Cráter adaptable ON; los 91 archivos coinciden entre compilado, paquete, BDS aislado e instalación compartida. Sports conserva sus bytes. [Paridad](../../evidencias/0.1.8/entrega_verificada.json). Sigue pendiente el [guion humano breve](../pruebas/PRUEBA_CRATER_0_1_8.md) para aspecto del cráter y espera. Ningún hito Hecho; la percepción y el rendimiento móvil permanecen por confirmar.
