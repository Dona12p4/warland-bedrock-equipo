# Barrido de guadaña en tercera persona · 0.1.45

3 de diciembre de 2026. El usuario acepta la fluidez FP de 0.1.44 («Ahora si») y pide corregir TP sin estropear FP. **Corrección implementada, Por validar en cliente.** La aceptación anterior de FP permanece [ind]; no se convierte en validación de TP.

## Evidencia y diagnóstico

Nuevo `Arma.mp4`, actualizado a las16:56, 3,9665 s: vista frontal en tercera persona, varios ataques en posición fija. [Identidad](../../evidencias/0.1.45/video_revisado.json), [contacto](../../evidencias/0.1.45/contacto_video.jpg), [detalle](../../evidencias/0.1.45/detalle_ataque.jpg). Se observa elevación/inclinación del arma, cruce delante del torso y bajada durante el barrido; no reproduce la lectura plana de FP. La cámara frontal invierte izquierda/derecha del espectador respecto al jugador; esa inversión por sí sola no es un fallo.

Hecho en código: R19 calculaba TP con una base fija Rx(-110), mientras el hueso de mano hereda el ataque variable del brazo. Además, la base del barrido copiaba los ejes de cámara FP; en el espacio del personaje eso orientaba la media vuelta hacia el semiplano posterior. La [geometría vanilla](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/models/entity/humanoid.custom.geo.json) confirma rightItem→rightArm→body. Las [animaciones vanilla del jugador](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/player.animation.json) definen el agarre -18° y los canales de swing del brazo. El modelo matemático representa el caso estacionario del vídeo; no se afirma medir la matriz final de una skin en cliente.

## R20: cambio limitado a TP

- Conserva **exactamente** clip de ataque FP, ambos reposos, geometría, textura/UV, escala y reloj visual aceptado de R19. Mismo cooldown/duración 0,70 s, 121 claves, fases 30/30/40 % y 180°.
- Recalcula únicamente scythe_pose TP: prepara hacia la derecha del jugador (+X en espacio Blockbench), cruza por delante (-Z) y termina a la izquierda (-X), con hoja plana durante el barrido. Base de agarre derivada de vanilla: 18−125 = −107°.
- Añade compensación exclusiva de ataque TP en scythe_grip. Lee el ataque nativo del brazo, independientemente de la fase visual suavizada. No modifica player.entity, el brazo, otra arma ni el daño.
- Compensación matricial, no resta de ejes arbitraria: si P(t) es la orientación del brazo y G0 la del agarre, se resuelve G(t)=P(t)^−1·P(0)·G0. La posición G0·h−G(t)·h conserva el punto de agarre h=[0,2.46,−1.33]. El cuerpo conserva su giro natural; no se desplaza el arma a una mano virtual fija.
- La compensación vale exactamente cero fuera del ataque y en FP. El attachable añade un cálculo independiente para TP; las instrucciones originales del reloj, initialize y animate siguen idénticas.

Fuente editable `models_src/items/weapons/revision_20/`: modelo Blockbench, copia compatible 4.x, export, cálculo de curvas y `compensacion_tp.mjs`. R19 y paquetes anteriores intactos. Generador apunta a R20; no hay parches aislados al RP ni nuevas opciones de menú.

## Comprobaciones y límites

**511 pruebas del addon y 6 de fuente pasan.** Las nuevas pruebas recomponen el brazo y la compensación en 999 fases, comprueban orientación y punto de agarre, cero fuera de ataque y ausencia de cambios en FP/poses/BP. También se verifica el semiplano delantero de la media vuelta. Se evalúan las expresiones emitidas con trigonometría en grados; no es ejecución del cliente Bedrock.

Blockbench comprueba huesos/tiempos, pero omite los canales Molang de compensación; la comprobación numérica cubre esas expresiones. La geometría no cambia. Prueba de suelo no aplicable a un attachable: plano de estudio -1000; no se usa como evidencia de ausencia de clipping en el cuerpo.

[Comparación del paquete](../../evidencias/0.1.45/cambios_paquete.json): solo animación/attachable de Guadaña y tres archivos de versión cambian; **151 archivos idénticos** a0.1.44. El ataque FP y su reloj no cambian; scripts de combate, lanza, daño, costes, durabilidad, selección de secundarios y bloqueo creativo intactos.

Por confirmar: resultado TP con skin/cliente real, balanceo de caminata, agacharse, otras poses y efectos que alteren el swing. Se compensa el ataque estándar del brazo, no todas las animaciones posibles de movimiento/skin. La pequeña oscilación de reposo y el giro corporal siguen heredados. No se garantiza contacto visual perfecto en todas las poses ni se marca Hecho.

## Única prueba breve · 15–20 s

| Caso | Esperado | Estado |
|---|---|---|
| TP frontal: 2 ataques quieto | Armar a la derecha del personaje, corte horizontal por delante, recuperar; mango en la mano | No probado |
| TP desde atrás: 1 ataque | Mismo sentido respecto al personaje; no recorrer la espalda | No probado |
| FP: 1 ataque | Misma postura y fluidez aceptadas en0.1.44 | No probado |
| Cambiar ítem durante ataque | Sin compensación residual al volver | No probado |

No repetir forja ni pruebas del meteorito. Indicar dispositivo y modo gráfico; si hay aviso, texto literal.

## Qué sigue en las armas

1. Confirmar este ajuste TP y conservar FP aceptada. Es el pendiente visual inmediato de A5.
2. Revisar/ajustar la lectura de las habilidades ya implementadas: Pulso Gravitatorio de la Lanza y carga/golpe con Marchitamiento de la Guadaña. El usuario había pedido que se entienda mejor qué hace cada activa. No añadir daño nuevo.
3. Completar en un lote la validación de A1/A3/A4/A6: controles PC/móvil, coste de Luz (12 durabilidad), sacrificio de Guadaña (4 HP), cooldowns persistentes, cambio de ranura/reconexión, principal y hasta dos secundarios. Casos aún pendientes; no repetir los ya aceptados sin motivo.
4. Resolver A2 antes de abrir forja con objetos personales: preservar encantamientos/desgaste y recuperación segura tras cierre abrupto. El laboratorio sigue usando muestras. Hito0A (custodia de inventario/PvP regional) sigue pendiente antes de esa integración regional.
5. Arco de Horizonte y Dagas de Sombra: A7 posterior a cerrar la primera pareja. Diseño aprobado; implementación no iniciada en este tramo.

No se empiezan estos trabajos adicionales con esta entrega. Estado detallado en [PLAN_DESARROLLO](../../PLAN_DESARROLLO.md).
