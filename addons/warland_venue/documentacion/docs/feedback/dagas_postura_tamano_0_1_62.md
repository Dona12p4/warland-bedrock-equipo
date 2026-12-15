# Dagas · postura y tamaño 0.1.62

**Resultado posterior:** el usuario considera mejor la colocación, pero confirma tamaño demasiado pequeño y mano sobre hoja en TP: **Falla [ind][PC]** para tamaño/agarre. [Corrección siguiente](dagas_agarre_tamano_0_1_63.md). La separación FP se conserva según su valoración.

**Visibilidad 0.1.61: Pasa [ind][PC], por confirmación del usuario y vídeo «Arma.mp4». Nueva postura/tamaño instalada en 0.1.62, Por validar.** La aprobación se limita a que aparecen ambas dagas; no valida todos los casos de mano secundaria o móvil.

## Vídeo y alcance aprobado

Se revisó el vídeo actualizado «Arma.mp4», 63,766733 s; el usuario aclaró que no era «Armas.mp4». Ambas se ven en FP y TP. La izquierda queda próxima al centro en FP; en TP el filo mira arriba. Se pide una daga a cada lado como en sus respectivas manos, corregir el filo y usar aproximadamente media espada vanilla como referencia de tamaño. [Contacto](../../evidencias/0.1.62/contacto.jpg), [detalle FP](../../evidencias/0.1.62/fp_detalle.jpg), [TP](../../evidencias/0.1.62/tp_side.png), [registro y hash](../../evidencias/0.1.62/feedback.json).

R7 cambia únicamente posiciones, rotaciones TP y escalas de presentación. Conserva el modelo de 112 cubos, UV, PNG, pivotes, bindings, un único clip `hold` de R6 y la prioridad de objetos reales en secundaria. No agrega manos artificiales ni otro ítem. La copia izquierda sigue siendo cosmética; ataque, partículas, forja, dash y recarga de 5 s permanecen intactos. R4/R5/R6 y paquetes publicados no se sobrescriben.

## Valores de presentación

Valores **Blockbench**; el exportador invierte posición X y rotación X/Y para Bedrock.

| Parte | Rotación BB | Posición BB | Escala activa |
|---|---|---|---|
| FP derecha | `[15.069291, 0, 15.619392]`, conservada | `[1.5, 1, 0]` | `0.65` |
| FP izquierda | `[15.069291, 0, -15.619392]`, conservada | `[-20.5, 1, 0]` | `0.65` |
| TP derecha | `[90, -83, -90]` | `[0, 0, 0]`, conservada | `0.85` |
| TP izquierda | `[90, 65, 90]` | `[0, 0, 0]`, conservada | `0.85` |

El marco común FP no cambia. La separación lateral pasa de 10,5 a 22 unidades; cada daga sube una unidad en ese marco y se reduce de 0,8 a 0,65. El objetivo es despejar el centro y colocar los mangos hacia las dos esquinas inferiores. El encuadre depende del FOV y movimiento del cliente.

En TP no se suman giros a ciegas: se aplica una corrección de −38° alrededor del eje X global de estudio y 180° sobre el eje longitudinal local Y, compensando la jerarquía de cada mano. En reposo aproximado, ambas puntas quedan `[0, -0.173648, -0.984808]` (frente y 10° abajo) y sus filos `[0, -0.984808, 0.173648]` (abajo). El brazo derecho incluye los 18° de sostén vanilla; respiración y marcha añaden sus movimientos. [Fuente oficial de animación del jugador](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/animations/player.animation.json).

## Tamaño: medida frente a estimación

El modelo aprobado mide 11,893233 unidades longitudinales incluyendo los giros de sus cubos. TP a 0,85 equivale a unos 10,109248 de esas unidades; FP a 0,65, a 7,730602. La [espada de hierro oficial](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/textures/items/iron_sword.png) usa sprite 16×16, pero no publica una geometría equipada comparable al modelo. [hand_equipped](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_hand_equipped?view=minecraft-bedrock-stable) define render como herramienta, no su longitud final.

Por ello **media espada es una referencia visual aproximada, no una equivalencia demostrada** entre píxeles y unidades del modelo. Se deberá comparar en cliente con la misma vista y FOV. Los estudios de Blockbench no sustituyen esa comprobación. [Fuente, cálculos y vistas R7](../../models_src/items/weapons/shadow_daggers/revision_07/README.md).

## Una prueba visual breve

Reconectar, aceptar el paquete actualizado y usar las Dagas existentes. Comenzar con la secundaria vacía; no requiere forjarlas otra vez.

| Caso | Esperado | Resultado |
|---|---|---|
| FP en reposo y al caminar | Una daga a cada lado, centro libre y mangos situados hacia ambas manos | No probado |
| TP frontal y lateral | Agarre en el mango, filo abajo, punta hacia delante ligeramente baja | No probado |
| Comparar con una espada vanilla, misma vista/FOV | Daga compacta, cercana a media espada en longitud aparente | No probado |
| Un golpe; FP → TP → FP; cambiar ranura | Conserva visibilidad y vuelve a la postura correspondiente | No probado |
| Objeto real en secundaria y retirarlo | Conserva el objeto y reaparece la izquierda al vaciarla | No probado |

Registrar Pasa/Falla/Rechazo conservador/No probado, dispositivo, versión, FOV y contenido de secundaria. No se amplía la aceptación a lo no mostrado. Ningún hito Hecho; pasiva de escudo, forja personal, recarga al reconectar de primera pareja e Hito 0A siguen pendientes.

## Entrega técnica

622 pruebas pasan; 4 archivos cambiados y 178 idénticos a 0.1.61. 1853 protegidos intactos. Carga aislada y compartida sin errores nuevos. [Verificación](../../evidencias/0.1.62/entrega_verificada.json). No sustituye la comprobación de postura y tamaño en cliente.
