# Prueba única · lingotes astrales 0.1.27

Estado: **Crafteo, refinado y apariencia aceptados por el usuario [ind]; reconexión personal confirmada por reporte directo**. Un administrador en Supervivencia; no requiere otro participante ni lanzar meteoritos. Mantener los resultados en este archivo.

Reconectar y aceptar el paquete de recursos actualizado. Preparar mesa de trabajo, alto horno, horno normal y combustible. Materiales: 16 fragmentos astrales, 1 fragmento de eco y 1 rosa de Wither.

Si faltan materiales en el servidor de pruebas, el administrador puede obtenerlos en el chat:

```mcfunction
/give @s warland_meteor:fragment 16
/give @s minecraft:echo_shard 1
/give @s minecraft:wither_rose 1
/give @s minecraft:coal 2
/give @s minecraft:crafting_table 1
/give @s minecraft:blast_furnace 1
/give @s minecraft:furnace 1
```

Para cada bruto, poner ocho fragmentos astrales alrededor del catalizador central. Fragmento de eco → Luz; rosa de Wither → Oscuridad. Cocinar los brutos en alto horno.

| Orden | Acción y resultado esperado | Resultado |
|---|---|---|
| 1 | Fabricar ambos brutos en mesa: cada uno consume 8 fragmentos y 1 catalizador; entrega exactamente 1. Revisar nombres e iconos R1. | Véase resultado detallado abajo. |
| 2 | Intentar refinar un bruto en horno normal: no cocina. Pasarlo al alto horno con combustible: consume 1 bruto y entrega 1 refinado. Repetir con la otra rama. | Véase resultado detallado abajo. |
| 3 | Ver los dos lingotes R4 en inventario y mano; sin cuadros faltantes ni cambios de silueta. Guardar/salir/volver: mismos IDs y cantidades. | Véase resultado detallado abajo. |

No se añaden avisos de chat propios al fabricar o cocinar; se utiliza la interfaz nativa. Si aparece cualquier error, copiar el texto exacto. Estas pruebas no cierran Hito 0A ni validan PvP, muerte o custodia de inventario.

## Resultados del usuario · 3 de diciembre de 2026

Aceptación expresa: «para mi todo funciona correctamente». [Revisión y tiempos](docs/feedback/revision_lingotes_0_1_27.md), vídeo `evidencias/Testing new ore.mp4`.

- Dispositivo y versión exacta del cliente: no reconfirmados. Recorrido individual [ind]; sin atribuir móvil.
- Entorno: orilla/río y ladera con vegetación/ovejas; mesa, altos hornos y hornos normales próximos a X119/Y64/Z615.
- Caso 1 — **Pasa**: ambas recetas visibles y resultados retirados (4:26–4:35). Fabricación en Creativo, con materiales suministrados; no afirmar un recorrido completo en Supervivencia.
- Caso 2 — **Pasa**: ambas ramas refinadas en alto horno; negativos breves de ambas en horno normal. El ahumador se comprobó previamente en BDS aislado, no en este vídeo.
- Caso 3 — **Pasa, apariencia**: cuatro materiales legibles y aceptados. **Pasa, reconexión personal [ind], según reporte directo posterior**: «Entre y sali del server con los objetos y los mantuve». No se atribuye esta comprobación al vídeo ni se infieren cantidades exactas no indicadas.
- Nombres/interfaz observados: «Lingote de Oscuridad sin refinar», «Lingote de Luz sin refinar», «Lingote de Luz Refinado», «Horno de fusión», «Horno». Sin error nuevo observado de materiales en los fotogramas revisados; audio no evaluado.

No se marca ningún hito Hecho ni se valida Hito 0A/PvP con este resultado. La comprobación de reconexión pendiente queda cubierta por el reporte directo del usuario.
