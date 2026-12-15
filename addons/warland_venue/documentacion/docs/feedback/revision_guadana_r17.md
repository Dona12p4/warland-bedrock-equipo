# Revisión R17 · tumbar, barrer180° y recuperar

3 de diciembre de2026. Usuario dice que el movimiento deR16 está bien y pide tumbar primero la guadaña, barrer horizontalmente de0° a180° y volver a reposo. Se mantiene la condición vigente de **vídeo antes de integrar**. Servidor y paquete siguen en0.1.41; no se crea una versión nueva.

[Vídeo de revisión](../../previews/armas/revision_17/revision_guadana_r17.mp4),9,5s,720p60. Tres ciclos normales y uno al25%, con vista frontal y superior inclinada simultáneas. Cámara fija, sin efectos ni sonido. Aproximación del modelo de Blockbench, sin brazo vanilla ni FOV de Minecraft; no acredita el resultado en cliente.

## Interpretación y propuesta

Los ángulos0–180 se aplican al barrido horizontal alrededor del eje vertical del jugador, después de tumbar el arma. Tumbarla requiere una rotación combinada debido a la jerarquía existente; no basta con sumar90° al Y local. En la preparación quedan horizontales tanto el mango como el plano de la hoja. Durante todo el corte se conserva ese plano y el mango recorre derecha→frente→izquierda,180° completos. En recuperación se levanta a la vez que retorna a la pose aceptada. Desde la vista frontal una hoja plana se ve de canto; por eso el vídeo incluye la vista superior.

| Fase | Proporción | Tiempo nominal del ciclo0,70s |
|---|---:|---:|
| Tumbar y preparar |30%|0,210s|
| Barrer horizontal0→180° |30%|0,210s|
| Levantar y recuperar |40%|0,280s|

Duración/cooldown, textura, geometría, UV, poses de reposo y mecánicas conservados. Solo propuesta de offsets de ataque FP/TP en revisión nuevaR17. R16 queda como referencia anterior.

## Cálculo y comprobación

Tras `scythe_art Rx45`, el mango local apunta a+Z y la normal de la hoja a+X. La orientación preparada en espacio de estudio es `Ry(-90)×Rz(90)`: normal a+Y, mango a−X. El cruce aplica `Ry(ángulo)` de0 a180 sobre esa base. Preparación/recuperación interpolan orientaciones con cuaterniones y smoothstep; la conversión a Euler mantiene continuidad al exportar. Se calcula local=`inversa(padre)×objetivo` y se resta la pose aceptada para obtener los offsets. El arte no se deforma.

Fuentes en `models_src/items/weapons/revision_17/`: .bbmodel editado y exportado con MCP de Blockbench, copia4, configuración, cálculo y claves. El generador activo no se toca: sigue apuntando aR15.

Seis pruebas de estudio pasan: arte/reposos iguales, offsets cero en extremos, plano horizontal durante el cruce, media vuelta de un solo sentido y exactamente180°, continuidad Euler, BP propuesto limitado y cooldown0,70s intacto. La prueba recompone matrices desde el JSON exportado; no se limita a comprobar que la configuración dice180. Blockbench no detecta huesos inexistentes ni claves conflictivas. No acredita contacto con la mano.

En ambas vistas el primer y último fotograma sin rótulos son idénticos. [Comprobación y huellas](../../previews/armas/revision_17/comprobacion.json). Los archivos activos, revisiones anteriores y paquetes permanecen intactos. No se compila/publica el addon porque este tramo es de revisión visual.

## Pendientes

- Aprobación visual deR17 antes de integrar. El visto bueno al movimientoR16 no se interpreta como aprobación automática de esta nueva secuencia.
- Alcance de rotura de bloques: sigue preparada la propuesta `can_destroy_in_creative=false`, sin instalar. La pregunta creativo frente a todos los modos continúa pendiente; este mensaje solo precisa la animación.
- Tras integrar: comprobar combinación con brazo nativo, cruce/reposo, cambio de ítem, spam y bloques. Nada marcado validado en cliente ni Hecho.
