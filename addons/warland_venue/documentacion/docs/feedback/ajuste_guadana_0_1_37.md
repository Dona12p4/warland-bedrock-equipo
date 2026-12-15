# Guadaña: filo, tamaño y mano · 0.1.37

3 de diciembre de 2026. Usuario solicita orientar el filo hacia delante, aumentar tamaño FP y corregir el mango atravesando la mano en TP. [Captura anotada](../../evidencias/0.1.37/feedback_usuario.png). El reporte del agarre TP se toma como fallo comunicado por el usuario [ind]; esta captura solo muestra FP, sin inferir dispositivo. **Por validar** la corrección.

Se interpreta «hacia delante» como la dirección de mirada. Mantiene verticalidad aproximada del mango y cambia el giro de la hoja en profundidad. La escala pasa de0,8 a0,95 (+18,75%). No se modifica forma, textura, colores, daño, controles ni habilidades.

| Vista | Rotación Bedrock XYZ | Posición Bedrock XYZ | Escala |
|---|---|---|---|
| FP | `[136.56,59.01,4.99]` | `[0.66,2.19,0.86]` | `[0.95,0.95,0.95]` |
| TP | `[-45,0,180]` conservada | `[0,2.46,-1.33]` | `[1,1,1]` implícita |

Son valores del hueso `scythe_pose`, no coordenadas globales. Fuente [R10](../../models_src/items/weapons/revision_10/README.md), R9 y paquete0.1.36 inmutables. El pivote `[0,24,0]` y las tres rotaciones estáticas permanecen iguales.

## Motivo técnico

FP conserva el procedimiento de compensación de la jerarquía de [R9](ajuste_guadana_0_1_36.md); en el objetivo de estudio la orientación horizontal cambia de+20 a−35°, conservando inclinación10°. La cara permanece visible y la hoja avanza en profundidad. Los ángulos resultantes no se suman directamente a los del jugador.

TP: el pivote estaba en el mango, pero eso no garantiza el contacto correcto con la parte baja de la mano. Se desplaza el conjunto 2,5 unidades hacia abajo y1,25 hacia delante en espacio del brazo; compensando la raíz Blockbench−125°X se obtiene `[0,2.46,-1.33]`. No se gira ni escala TP. El mango todavía debe entrar en el puño para parecer sujeto; el objetivo es evitar que cruce la muñeca o el antebrazo, sin dejarlo flotando.

[Vistas FP](../../evidencias/0.1.37/estudio_fp.png) y [TP con brazo de referencia](../../evidencias/0.1.37/estudio_tp.png): estudio ortográfico, encuadre automático, no captura de Minecraft. No acreditan FOV, swing, skin del jugador ni móvil. La referencia TP usa brazo clásico; el agarre con brazos finos debe comprobarse en cliente.

## Comprobaciones

491 pruebas pasan;57 JSON/151 archivos y enlaces verificados. MCP sin errores en outliner/degenerate/huesos/tiempos. Bounds FP min `[-4.583,10.68,-13.171]`, max `[11.385,28.393,0.793]`; TP min `[-0.5,14.697,-18.922]`, max `[0.5,30.971,5.311]`; caben en bounds existentes. Suelo−1000 solo evita un chequeo no aplicable a armas; detachment no corre porque los padres no tienen cubos.

Comparación exacta: cambia únicamente la animación de Guadaña y tres archivos de versión. Geometría, PNG, attachable, definición BP y Lanza idénticos. Fuente/export/hash y copias compiladas/paquete/servidor se verifican por separado. [Evidencia](../../evidencias/0.1.37/README.md).

## Única prueba breve

Con la guadaña existente, un jugador; grabar20–30s estimados y anotar dispositivo/versión:

| Caso | Esperado | Resultado |
|---|---|---|
| FP reposo y caminar | Mayor tamaño; hoja hacia delante y mango aproximadamente recto | [ ] No probado |
| Dos golpes | Regresa al agarre; sin recortes evidentes ni cambios de textura | [ ] No probado |
| TP de lado y frente | Mango sujeto en la parte baja de la mano, sin atravesar muñeca/antebrazo ni flotar | [ ] No probado |

Pasa / Falla / Rechazo conservador / No probado. No hay avisos nuevos ni se pide repetir la forja. Las animaciones/partículas nuevas siguen pendientes hasta aceptar este agarre.

## Archivos y ajustes

Modificados `addon/tools/equipment_assets.mjs`, `addon/tests/equipment_assets.test.js`, versiones de package/lock, manifiestos, Version.js y release_manifest; RP funcional: `addon/resource_packs/animations/void_scythe.animation.json`. Nuevos editables/exportaciones en `models_src/items/weapons/revision_10/`, evidencia0.1.37 y paquete0.1.37. Índices/plan/changelog/historial/guion actualizados. Ningún otro ítem cambia.

Para tamaño FP, variar los tres0,95 juntos en el clip. La posición TP `[0,2.46,-1.33]` es independiente de FP. Editar el modelo fuente, exportar y recalcular `exportacion.json` antes del build; no cambiar solo el RP generado. Para volver atrás seleccionar R9 en generador y publicar nueva versión, sin sobrescribir paquetes existentes.
