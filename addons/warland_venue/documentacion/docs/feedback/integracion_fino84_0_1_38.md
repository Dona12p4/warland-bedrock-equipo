# Integración de fino84 · 0.1.38

3 de diciembre de 2026. Usuario: «El fino84 me gusta ponlo asi». Se aprueba la **vista de estudio fino84**, no la variante2/−82 ni un resultado de cliente todavía no observado. Estado de integración **Por validar en Minecraft**.

[Vista elegida](../../previews/armas/revision_11/fino84.png) · [Registro original](../../models_src/items/weapons/revision_11/afinado.json) · [Fuente integrada R12](../../models_src/items/weapons/revision_12/README.md).

| Propiedad FP de scythe_pose | Valor Bedrock |
|---|---|
| Rotación XYZ | `[-160.67,74.25,79.02]` |
| Posición XYZ | `[0.66,2.19,0.86]` |
| Escala XYZ | `[0.8,0.8,0.8]` |

Es el giro−84° sobre el eje real del mango calculado desde R9. La escala0,8 corresponde exactamente al estudio aprobado, no a0,95 de0.1.37. La TP se conserva íntegra desde0.1.37: rotación `[-45,0,180]`, posición `[0,2.46,-1.33]`, escala1. No cambia geometría, textura, pivote, attachable, definición BP, estadísticas, Lanza ni ataques/partículas. R8/R9/R10/R11 y paquetes anteriores se conservan.

R12 evita modificar el estudio R11 y mantiene una fuente editable con FP aprobado y TP instalada. Generador `addon/tools/equipment_assets.mjs` seleccionaR12. Tests comprueban que FP coincide con `fino84` y que TP coincide conR10. Animaciones1.8.0 conservadas. Bounds FP min `[-3.788,12.754,-10.947]`, max `[9.845,27.355,0.856]`, dentro de los límites existentes. Blockbench: outliner/unlisted_nodes/degenerate sin incidencias.

491 pruebas pasan;57 JSON/151 archivos. Comparación con0.1.37: únicamente animación Guadaña y tres archivos de versión. [Contenido e instalación](../../evidencias/0.1.38/README.md). Pruebas automáticas y aprobación del render no validan el cliente.

**Comprobación breve:** con la guadaña existente, reposo, caminar y dos golpes; confirmar que aparece el perfil elegido y vuelve a la postura. Vistazo TP para descartar cambio. No repetir forja. Si se activó algún complemento RP experimental1/2/3, desactivarlo para ver la pose integrada. Registrar dispositivo/FOV y Pasa / Falla / Rechazo conservador / No probado. Por ahora: **No probado**.

Cambian fuente nuevaR12, selector de recursos, caracterización y archivos de versión; RP funcional modificado: `animations/void_scythe.animation.json`. Documentación vigente actualizada. No se implementan en este tramo las mejoras de animaciones/partículas que siguen pendientes tras cerrar el agarre.
