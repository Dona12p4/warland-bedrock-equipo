# R11 · tres variantes de perfil FP, desde R9

3 de diciembre de 2026. Estudio solicitado, **sin integración ni actualización del servidor**. [Galería](../../../../previews/armas/revision_11/index.html) · [Referencia](referencia_guadana_fp.png) · [Valores](variantes.json) · [Comprobación](verificacion.json).

## Ítems ambiguos resueltos

El usuario cita R9/0.1.36 y pide crear R10. R10 ya existe, corresponde a0.1.37 instalada y tiene un ajuste TP posterior. Para respetar respaldos inmutables, este estudio usa **R11**. Las tres fuentes derivan deR9, con TP deR9 intacta; los paquetes de prueba contienen **únicamente la definición FP**, por lo que no sustituyen la TP de la versión que ya esté instalada. R8/R9/R10, BP, attachable, geometría, texturas, stats, compilado y servidor permanecen intactos.

## Resultado y comparación

| Variante | Giro sobre eje real del mango, desde R9 | Rotación Bedrock XYZ | Posición XYZ | Escala |
|---|---|---|---|---|
| 1 · perfil moderado | −75° | `[166.43,74.73,44.94]` | `[0.66,2.19,0.86]` | `0.8` |
| **2 · recomendada** | **−82°** | `[-167.62,74.8,71.8]` | `[0.66,2.19,0.86]` | `0.8` |
| 3 · perfil marcado | −90° | `[-143.43,71.41,97.04]` | `[0.66,2.19,0.86]` | `0.8` |

1 conserva más cara y un gancho fácil de leer. 2 reduce más la cara ancha y todavía separa la punta del mango; recomiendo empezar por ella. 3 comprime más el gancho y muestra más canto. Las tres conservan el eje del mango deR9. Mantengo posición/escala para aislar el giro.

**Límite visible:** la geometría original es una silueta extruida. Girarla no puede crear el arco más alto y abierto dibujado en rojo; totalmente de canto el gancho casi desaparece. Estas son aproximaciones de postura dentro de la restricción de no alterar geometría. Tampoco se garantiza que no tape la mira en todos los FOV: las vistas son estudios ortográficos con encuadre automático, no capturas de juego.

## Método

Barrido previo **±60°, ±75°, ±90°**, vistas individuales en la galería. El sentido positivo comprime el gancho casi hasta una línea en+60/+75 y acaba llevándolo al lado contrario en+90. Se conserva el sentido negativo, que mantiene la punta hacia el centro. Afinado de−80/−82/−84 en pasos de2°. Se eligen−75/−82/−90 para una comparación humana distinguible; no nueve pruebas casi iguales.

En el modelo el mango sigue `[0,1,1]`; `scythe_art` con Rx45° lo lleva a +Z local de `scythe_pose`. Por eso el giro correcto es **R_pose × Rz(giro)**. Sumar al último Euler (−28,07) equivale a premultiplicar otro giro y puede inclinar el mango. La posición no corrige una inclinación. Se recompone Euler XYZ tras el giro local; los saltos de signo al cruzar180° no implican una vuelta extra. Redondeo a0,01°; error del eje <0,0002 por componente. Modelos editados/exportados con MCP Blockbench; JSON1.8.0 conservado. Outliner/degenerate sin incidencias; TP y arte comparados exactamente.

## Probar en Minecraft

[Variante1](pruebas_rp/venue_guadana_fp_variante_1.mcpack) · [Variante2](pruebas_rp/venue_guadana_fp_variante_2.mcpack) · [Variante3](pruebas_rp/venue_guadana_fp_variante_3.mcpack).

Son **complementos de recursos**, no addons nuevos ni sustitutos de Venue. Requieren Venue ya activo y una guadaña existente. Importar los tres y activar **solo uno**, con prioridad sobre Venue, en un mundo local de prueba; salir del mundo antes de cambiarlo. Orden sugerido2→1→3. Los packs globales pueden quedar por debajo de los recursos obligatorios del servidor: no se promete que sirvan para alternar dentro del servidor compartido. El servidor sigue0.1.37 y no se ha reiniciado ni modificado.

El paquete contiene solamente manifest y un archivo de animación con el identificador FP existente; no define TP, geometry, textures, attachables ni items. Los UUID distinguen las alternativas y no coinciden con Venue. [Sobrescritura por identificador](https://learn.microsoft.com/en-us/minecraft/creator/documents/overwritingassets) y [prioridad de paquetes](https://github.com/MicrosoftDocs/minecraft-creator/blob/main/creator/Documents/ResourcePack.md). El resultado efectivo del overlay sigue **No probado en cliente**.

Un solo recorrido de20–30s por variante: reposo, caminar, dos golpes y vistazo TP. Anotar número/FOV/dispositivo y Pasa / Falla / Rechazo conservador / No probado. Sin repetir forja. TP debe verse igual a la instalada; si cambia, detener esa prueba y comunicarlo. Desactivar los tres devuelve el FP del paquete base.

## Números para afinar

Usar [calcular_pose.py](calcular_pose.py); solo imprime valores, no toca archivos:

```sh
python venue/models_src/items/weapons/revision_11/calcular_pose.py -82
python venue/models_src/items/weapons/revision_11/calcular_pose.py -84
python venue/models_src/items/weapons/revision_11/calcular_pose.py -82 --subir 1
python venue/models_src/items/weapons/revision_11/calcular_pose.py -82 --acercar 1
```

- **Girar más de perfil:** −82→−84, y sustituir los tres ángulos calculados. No modificar aisladamente71,8 como si fuera el eje del mango.
- **Subir:** `--subir 1` produce posición `[0.019,2.926,0.641]`.
- **Acercar:** `--acercar 1` produce `[-0.047,1.735,1.402]`.

Altura/acercamiento son direcciones del preset FP de Blockbench usado enR9; aproximaciones a comprobar con el FOV y balanceo del cliente. Mantener escala0,8 en esta comparación. Las fuentes .bbmodel usan el signo contrario en X/Y de rotación y X de posición; la tabla muestra valores **exportados Bedrock**.
