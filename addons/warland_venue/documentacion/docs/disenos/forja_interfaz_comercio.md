# Herrero: catálogo e inventario · 0.1.70

Actualización 0.1.71: casos individuales de 0.1.70 aceptados por reporte. Usuario pide eliminar selección de pieza única y reunir muestras/campamento sin botón de laboratorio: implementado, nueva UX Por validar. Combustible obligatorio (2 polvos de blaze) y recuperación A2 serán requisitos del lote personal; [salida propuesta](salida_forja_personal_A2.md). Las referencias al acceso anterior de laboratorio abajo describen 0.1.70.

Decisión del usuario: interfaz propia con aspecto de comercio, ofertas con iconos, elección de pieza desde inventario y resultado visible. Integra la función del laboratorio en el herrero del campamento ya aceptado visualmente [ind]. Estado: Por validar; implementado en 0.1.70, cliente No probado.

## Alcance del lote

Interactuar con el herrero con cualquier objeto o la mano vacía abre cuatro ofertas. Cada oferta muestra resultado y coste. Lanza, Guadaña y Arco permiten elegir una pieza concreta de las 36 ranuras, distinguiendo nombre, ranura, desgaste y encantamientos. Dagas utiliza sus materiales sin exigir sostener palos. Confirmación explícita antes de cobrar; cancelar no cambia el inventario.

Se reutiliza ActionFormData con iconos y textos de intercambio. Es un catálogo de formularios Bedrock, no la ventana nativa con ranuras arrastrables del aldeano. No se reemplaza `server_form.json`: los otros menús y Sports conservan su presentación. Documentación: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/actionformdata?view=minecraft-bedrock-stable .

## Seguridad y límites conservados

Primer lote con muestras marcadas, igual que el laboratorio: A2 todavía no resuelve la recuperación de equipo personal ante un cierre abrupto. El catálogo informa esta limitación. La preferencia de interfaz no autoriza retirar esa protección. Se conserva el laboratorio anterior en Desarrollo como respaldo.

Se comprueban identidad y vigencia del campamento, distancia, cámara, salud y bloqueo por jugador antes/después de cada ventana y al cobrar. La pieza se vincula a su ranura y fotografía de datos, no al objeto sostenido. Tras la selección se revalidan pieza y materiales; se reutiliza el diario y la prevalidación completa de encantamientos/desgaste. No se reconstruyen objetos ante conflictos.

Costes del laboratorio conservados: lanza de netherite + 1 Luz; hacha de netherite + 3 Oscuridad; arco + 1 Luz; 2 palos + 2 Oscuridad para Dagas. No introduce armaduras. Los 2 polvos de blaze, cupo de 2 forjas por visita, calendario y protección regional del diseño público siguen pendientes; estos precios de ensayo no sustituyen la economía aprobada en `herrero_warland.md`.

## Implementación y comprobación

Esfuerzo medio. Reutilizar una sola transacción con dos accesos: laboratorio sostenido y catálogo de campamento. Añadir volumen seleccionable al NPC sin cambiar su aspecto, animación ni ubicación. No tocar las revisiones artísticas publicadas.

Pruebas automáticas: mano vacía, elección entre duplicados, cambio de ranura seleccionada, cambio real de pieza/materiales, cancelación, cierre del campamento, cámara, equipo personal y Dagas sin sobrescribir inventario. Cliente: una sesión breve para abrir, elegir, cancelar y confirmar; comprobar también acceso móvil e iconos. Resultado inicial No probado. Un reinicio abrupto de forja personal permanece fuera de lo resuelto.
