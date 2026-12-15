# Paso Umbrío · recarga de 5 s · 0.1.59

El usuario aprueba reducir a la mitad la recarga: **10 → 5 segundos**. Solo cambia `SHADOW.cooldownMs` de10000 a5000; el adaptador usa esa única constante para reservar el vencimiento persistente. Conserva el movimiento de0.1.58: ventana de12ticks, objetivo4bloques con inercia, invisibilidad1s, partículas y ataque0,35s.

Los plazos ya guardados se respetan hasta vencer; las activaciones nuevas reservan5s. Cambiar de arma o reconectar no vuelve a reservar el plazo. El HUD deriva el tiempo restante del vencimiento: `Paso Umbrío · 5 s`, cuenta atrás y `Paso Umbrío · Listo · Usar`.

**Diseño R4 pendiente de aprobación, NO integrado.** [Preview de las dos dagas](../../models_src/items/weapons/shadow_daggers/revision_04/propuesta_pareja.png) · [Estudio FP aproximado](../../models_src/items/weapons/shadow_daggers/revision_04/estudio_fp.png). Usuario confirma offhand vacío y ausencia de la izquierda enR3: Falla [ind]; diagnóstico/encuadre en cliente pendiente, no resuelto por una imagen conceptual.

Prueba única junto con el [guion de movimiento](dagas_preview_y_dash_0_1_58.md), usando ahora5s:

| Caso | Esperado | Resultado |
|---|---|---|
| Usar quieto y después corriendo | Aporte visible; cercanía al objetivo4 desde suelo, sin TP | No probado |
| Reintentar antes de5s y al vencer | Bloqueado antes del vencimiento; vuelve a estar disponible al llegar a0 | No probado |
| Cambiar de arma/reconectar durante espera | Conserva el vencimiento, no reinicia la recarga ni da otro dash antes de tiempo | No probado |

Registrar dispositivo, cliente, superficie y avisos exactos. La preview requiere aprobación antes de integrar el diseño; ningún hito Hecho.


617 pruebas pasan;76JSON/182archivos comprobados. Solo4archivos de paquete cambian,178idénticos. Comparación contra0.1.58: la única diferencia del módulo de movimiento es la constante de recarga; adaptador y recursos intactos. Carga BDS aislada sin errores de contenido/script. No valida Player. [Evidencia](../../evidencias/0.1.59/README.md).

Instalada0.1.59 junto con Sports1.10.50; TCP19132 abierto, sin errores nuevos de carga.182archivos iguales entre compilado/paquete/aislado/compartido y1629protegidos intactos. Respaldo `venue/integracion_servidor/respaldos/20261203_234303_786397301`. SHA `bb05fecd96ca4774c26daf3f16a16503ef6c75c63e84e3d29297831db58050de`. Cliente Por validar; R4 no integrada.
