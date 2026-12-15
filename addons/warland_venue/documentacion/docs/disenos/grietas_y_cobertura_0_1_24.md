# 0.1.24 · roca R9, grietas luminosas y cobertura del relevo

Refinamiento autorizado: el usuario elige la roca de «Diseño.mp4» (0.1.21) y brillo sólo en grietas magentas. Acepta caída/aterrizaje de la muestra0.1.23, pero señala que la nube llega después de formarse el cuerpo. Estado: **Por validar en cliente** esta corrección.

## Materiales R11

Se recuperan los píxeles de roca de R9 exactamente, incluido el cian; sólo se sustituyen los tres tonos magenta de núcleo y atlas de entidad. Dibujo, posiciones, alfa, UV, detalle16×16, fragmento y24núcleos conservados. Generador reproducible en `models_src/meteorito/revisiones/revision_11/materiales/`: guía creada mediante imagegen integrado y exportación técnica mediante sustitución de paleta; no se remuestrea la cuadrícula. Guía y prompt conservados.

Se restaura el sombreado normal (ambient_occlusion1, face_dimmingtrue). Ambos bloques mantienen emisión0: iluminar el suelo no es lo solicitado. El contraste procede de grietas más luminosas contra la roca original; no se promete emisión independiente del ambiente en oscuridad total. No añade PBR ni exige Vibrant Visuals. [Materiales documentados](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_material_instances?view=minecraft-bedrock-stable).

[Comparación de estudio](../../previews/meteorito/revision_11/README.md): misma geometría y luz, sin ser captura Bedrock. La percepción real sigue pendiente.

## Cobertura del cambio de forma

Hallazgo: antes había polvo al contacto y otra ráfaga en `completeVisual`, cuando ya estaban confirmados los bloques del cuerpo. La segunda podía cubrir la retirada de la entidad, pero no el comienzo de la colocación. «Vista texturas.mp4» muestra estructura visible y nube densa posterior; la latencia exacta de render cliente no puede deducirse de las órdenes del servidor.

Ahora se prepara cobertura cuatro ticks antes del asentamiento final, y la primera escritura espera a que esa cobertura lleve cuatro ticks emitida. En el flujo nominal esa espera coincide con el asentamiento ya existente; si se recupera tarde una escena se esperan como máximo cuatro ticks adicionales antes de colocar. Un segundo refuerzo sólo se permite tras doce ticks y con progreso de colocación, mientras quede cuerpo por construir. Se conserva el polvo del contacto y el del cierre: máximo cuatro ráfagas de104partículas, antes dos. Vida0,85s por partícula, sin emisores continuos ni repetición ilimitada durante atasco.

El registro, orden de bloques, límites de trabajo,24núcleos, trayectoria, cámara y partículas de aterrizaje de0.1.23 se mantienen. El anticipo reside en presentación; al recargar se vuelve a preparar cobertura antes de las escrituras restantes. Registros sin relevo fluido/agrupado mantienen ruta previa. Sin nuevos botones.

## Comprobación y límites

427pruebas automáticas pasan: incluye invariancia de roca/cian/alfa, separación de mineral, anticipo antes de escritura, espera al recuperar y límite de emisiones. Ensayo focal BDS: pendiente y reinicio durante colocación parcial seca, resultados en [evidencia](../../evidencias/0.1.24/README.md). La orden de partícula anterior a un bloque no confirma su recepción/visibilidad en cada cliente. Sólo el usuario puede cerrar la percepción del humo y las grietas; Hito0A continúa pendiente.

Incidencia previa hallada: comparación acuática Falla también con0.1.23. [Detalle](../feedback/incidencia_recuperacion_agua_0_1_23.md). No se declara validada la recuperación bajo agua.
