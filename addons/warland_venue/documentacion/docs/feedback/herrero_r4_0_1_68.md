# Herrero R4 aprobado · integración 0.1.68

El usuario aprueba la textura R4 y pide mantener la calidad y todos los elementos de las imágenes. Se exporta el **mismo `.bbmodel` de Blockbench**, sin redibujar, reducir el modelo ni sustituir materiales. Geometría, 33 cubos, rig y animaciones conservados; 198 caras usan las UV aprobadas. El PNG del pack es idéntico al incrustado en el modelo y al atlas de la preview. [Fidelidad y hashes](../../evidencias/0.1.68/fidelidad_r4.json).

Se integran también los desplazamientos aprobados: pared/horno/fogata un bloque atrás; herrero/yunque/afiladora delante; un barril de esquina; mesa y loseta retiradas. Carpa intacta, 30 bloques vanilla en 7 × 7. El NPC aparece un bloque adelantado, no encima del yunque. La retirada de escenas anteriores usa sus posiciones persistidas, no el nuevo plano.

La ropa, piel, ojos, pelo, broches, correas, botas y martillos siguen presentes. La animación vigente muestra el martillo en la mano al trabajar y oculta el de espalda; en las imágenes de reposo ocurre lo contrario. No se añaden ni eliminan accesorios. La luz del mundo, lluvia y modo gráfico afectan al resultado aparente; la preview no es una captura de Minecraft. **Arte aprobado; integración Por validar.**

Estaciones cerradas en esta preview. Sin forja pública, armaduras, calendario ni santuario. Identificadores, formatos, menú y registro conservados; armas, meteorito y Sports sin cambios.

## Prueba única · un administrador, 20–30 s

Reconectar para recibir el RP 0.1.68. `/warland_venue:menu` → Desarrollo → Herrero y campamento · Preview → Colocar delante de mí, en un claro plano 7 × 7 con 3 bloques de altura libres.

| Orden | Comprobar | Resultado |
|---|---|---|
| 1 | Frente y espalda del herrero: misma textura aprobada, sin caras vacías ni elementos perdidos. | No probado |
| 2 | Herrero/yunque/afiladora adelantados; forja atrás; un barril de esquina; sin mesa/loseta. | No probado |
| 3 | Martillado conserva contacto y separación del yunque. | No probado |
| 4 | Retirar preview: campamento y NPC retirados, suelo previo conservado. | No probado |

Avisos exactos, conservados:

- `[Venue] Preparando el campamento de bloques vanilla.`
- `[Venue] Campamento vanilla colocado: un herrero y bloques reales. Prueba visual, sin forja ni zona neutral.`
- `[Venue] Campamento retirado. Se recuperaron sus posiciones; los cambios ajenos se conservan.`

Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo [PC]/[móvil], modo gráfico, aviso literal y qué había cerca. Las 644 pruebas y sondas BDS no validan la apariencia en cliente. Ningún hito Hecho.
