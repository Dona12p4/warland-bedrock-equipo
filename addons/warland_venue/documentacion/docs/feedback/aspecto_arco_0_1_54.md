# Aspecto del Arco de Horizonte · 0.1.54

**Confirmación posterior del usuario:** «ya esta perfecto el arco». Aspecto de0.1.54 **Pasa [ind]**, sumado a las habilidades y forja con encantamientos aceptadas antes. Dispositivo y casos individuales de TP/móvil/multijugador no especificados; no se extiende la confirmación a esos subcasos. Ningún hito declarado Hecho.

**Estado al entregar, anterior a la confirmación:** ajuste visual Por validar. El usuario confirma que las habilidades le parecen correctas y que la forja con encantamientos funcionó. Se registra **Pasa [ind] en ese alcance**, sin extenderlo a móvil, todos los encantamientos/negativos, PvP, reconexión o Hito0A. Dispositivo no especificado en este mensaje. Ningún hito Hecho.

## Evidencia y cambios

`Arma.mp4` actualizado dura438,2334s. Se revisó un muestreo general cada24s y una secuencia de carga152–168s; no se afirma análisis completo fotograma a fotograma. Se observan disparos, aro turquesa, objetivo ardiendo y cuenta regresiva; el usuario confirma habilidades y forja. La flecha sostenida al tensar tiene una silueta de varilla poco definida. [Contacto general](../../evidencias/0.1.54/arma_contacto.jpg), [detalle](../../evidencias/0.1.54/cargas.jpg), [identidad del vídeo](../../evidencias/0.1.54/video_fuente.json).

- **Flecha de carga:** se usa la máscara completa del ítem `arrow.png` de Mojang, rotada90° para seguir la dirección de disparo del sprite: punta, asta y plumas reconocibles. Asta con colores vanilla; punta/plumas con acentos turquesa. Solo aparece mientras carga; no sustituye flechas disparadas ni cambia munición/daño.
- **Tamaño:** altura opaca de reposo R1=26px sobre PNG32 y modelo16unidades, equivalente a13unidades. Vanilla ocupa15px sobre PNG16, equivalente a15unidades. Escala **15/13=1,1538461538461537** (aprox.+15,4%) en `rightitem` del clip `wield`, compartida por FP/TP. Posiciones, rotaciones y tiempos de carga permanecen exactos. Igualar altura nominal no acredita encuadre exacto de todas las cámaras/FOV; cliente pendiente.
- Roca, engastes y cuerda conservados. PNG de reposo idéntico a0.1.53. La fuente está en `models_src/items/weapons/horizon_bow/revision_02/`; R1 y paquetes anteriores intactos. `presentacion.json` es el único punto del factor de escala. Generador exporta a RP; no hay parches exclusivos en el compilado.

[Estudio comparativo](../../evidencias/0.1.54/arco_estudio.png): vanilla, R1, R2 en reposo y dos estados tensados. Es una comparación2D con tamaño nominal, **no captura del cliente**.

## Verificación

**567 pruebas existentes pasan**. Build:70JSON/173archivos. BDS aislado carga sin errores de contenido/script; no valida apariencia. [Tests](../../evidencias/0.1.54/tests.log), [build](../../evidencias/0.1.54/build.log), [carga](../../evidencias/0.1.54/bds_carga.log).

Diferencia exacta respecto a0.1.53: tres PNG de carga, un JSON de animación con solo la escala añadida y tres archivos de versión. **7archivos cambian,166idénticos**. BP del arco, scripts de habilidades/forja, geometría, attachable, partículas, otras armas y meteorito idénticos. [Comparación](../../evidencias/0.1.54/cambios_paquete.json), [entrega](../../evidencias/0.1.54/entrega_verificada.json).

La recarga completa al reconectar de la primera pareja sigue como incidencia independiente. No se considera resuelta por aceptar las habilidades del Arco.

## Instalación

Instalada el03/12 a las21:40. **173 archivos iguales** entre compilado, paquete, aislado y compartido; **1202 protegidos intactos**. Venue0.1.54 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_214031_48172355`. SHA `86c96e228c59ff1bbefb6ccb3abdedbcedfe51d974b3618dec84efb586600f07`.

## Una comprobación visual · 20–30 segundos · un jugador

Usar el Arco de Horizonte existente y un arco vanilla, sin repetir forja ni todo el lote de habilidades.

| Caso | Esperado | Resultado |
|---|---|---|
| Alternar Horizonte/vanilla en reposo, misma cámara | Tamaño comparable, agarre estable y centro despejado. | [ ] No probado |
| Cargar y disparar Horizonte dos veces | Punta/asta/plumas visibles con detalles turquesa; la flecha acompaña la cuerda y desaparece al soltar. | [ ] No probado |
| TP breve en reposo/carga | Tamaño y agarre razonables; animación termina en reposo. | [ ] No probado |

Resultados: Pasa / Falla / Rechazo conservador / No probado. Indicar dispositivo/FOV si el encuadre falla. No hay avisos nuevos; permanecen los textos del [lote anterior](arco_horizonte_0_1_53.md).

## Fuentes

Texturas oficiales fijadas en [Mojang/bedrock-samples, commit15701fa9](https://github.com/Mojang/bedrock-samples/tree/15701fa9c13923f12662984c32c124327e40e3d3/resource_pack/textures/items); URLs y SHA por archivo en `revision_02/fuentes.json`. Referencias/animaciones previas siguen fijadas en R1. El cálculo de tamaño es una inferencia geométrica sobre esas fuentes y las medidas del PNG actual, no una medición en el cliente.
