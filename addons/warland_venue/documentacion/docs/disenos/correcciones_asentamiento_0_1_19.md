# 0.1.19 · asentamiento y continuidad aprobados

Estado: **Por validar; publicada e instalada**, por aprobación expresa del usuario de `revision_feedback_0_1_18.md`. La 0.1.18 se conserva como paquete inmutable y antecedente. Máximo dos ayudantes: geometría pura y auditoría independiente; coordinación integra presentación y entrega.

- Ajustar ubicación/recorte de la masa principal para quitar el efecto de repisa en pendientes fuertes. Conservar exactamente 24 núcleos y sus materiales, sin fabricar pilares ni aplanar el paisaje. Los registros persistidos mantienen sus celdas y recuperación.
- Dos emisiones finitas de polvo: contacto y relevo real tras confirmar bloques. La segunda precede unos ticks a ocultar la entidad, sin introducir otra espera por duración total del cráter. Conservar salida de cámara, anclaje de luz, audio y daño; sin interruptores nuevos.
- Presupuesto incremental y protecciones existentes. Comprobar pendientes adversariales, líquidos, contenedor tardío y recuperación en BDS aislado con el mismo candidato que se empaqueta. No interpretar ausencia de errores como aceptación estética.

Las emisiones instantáneas y su vida finita están documentadas en [Microsoft Learn](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/examples/particlecomponents/particle_effect?view=minecraft-bedrock-stable). La anticipación en ticks es orden de servidor; no confirma recepción simultánea ni ocultación perfecta en móvil/PC.

Después de instalar: **una sola prueba rápida completa**, caída en pendiente, extracción de un núcleo con herramienta válida tras abrir el sello y limpieza. Registrar avisos y resultado real. El usuario decidirá el cierre visual; después se valida custodia de inventario y se aborda PvP regional conforme a Hito 0A, sin habilitarlo por aprobar esta corrección.

## Presentación implementada en el candidato

`polvo_fractura` utiliza la textura de humo existente: 80 partículas por ráfaga y 0,85 s de vida. Dos ráfagas finitas, una al contacto y otra cuando el cuerpo está confirmado; sustituyen las tres emisiones temporizadas de 32 partículas y la cobertura de 48 (160 frente a 144). No se repite polvo durante una espera prolongada. La cobertura del relevo precede cuatro ticks al cambio opaco 0→10; se conservan los dos ticks de envío antes de retirar la entidad. No se vuelven a usar materiales translúcidos intermedios. Caracterización previa: 60 pruebas; candidato de presentación: 61 pasan. Percepción real Por validar.

## Asentamiento implementado en el candidato

Conserva exactamente el plan anterior cuando ya está conectado, al menos dos tercios de las columnas basales tienen apoyo y ninguna columna sin apoyo supera una casilla cardinal respecto a una apoyada. Si incumple, evalúa nueve traslaciones X/Z hasta dos bloques, recorta a la huella aprobada y conserva el mayor conjunto conectado. Como respaldo permite bajar las celdas hasta dos bloques; no cambia el centro ya sondeado ni el corredor. Conserva la extensión basal máxima de una celda existente, sin levantar pilares.

Recoloca los 24 núcleos con sus mismas procedencias de material dentro de la roca conservada y reserva tres vetas expuestas con corteza vecina. La prueba independiente sobre pared diagonal sintética registra 55/61 bases apoyadas y voladizo máximo uno; su espejo 46/51 y uno. No son mediciones del terreno exacto del vídeo. Se repite el criterio tras el corredor y se mantienen protecciones en todos los destinos nuevos. Un soporte aislado que no permita mineral/corteza dentro de esos límites se rechaza explícitamente, sin fabricar terreno. [Detalle, caracterización y límites](../../evidencias/0.1.19/forma/README.md).

Build central: 115 archivos/37 JSON y 418 pruebas automáticas pasan; ocho escenarios funcionales nativos y una sonda de pared pasan. Una repetición de coste adicional no reproduce el pico intermitente de 1.253 ms; causa sin determinar. [Entrega y límites](../../evidencias/0.1.19/README.md). Solo cambian seis archivos compilados (incluyendo manifiestos/versiones) y se añaden el helper de asentamiento y el polvo. Los recursos previos permanecen iguales.
