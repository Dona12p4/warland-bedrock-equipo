# Herrero R5 · 0.1.69

El usuario reporta que 0.1.68 está «muchísimo mejor», pero pide NPC/yunque a la izquierda y atrás, texturas menos caricaturescas y martillo derecho con chispas astrales. Ese reporte no valida todos los casos de la entrega anterior ni declara Hecho. El vídeo Herrero.mp4 disponible sigue siendo el de 77,350066 s revisado previamente; no se presenta como nueva captura de 0.1.68.

- Izquierda mirando de frente, hacia la forja (+X), y un bloque atrás (+Z). NPC (1,0,0), yunque (1,0,-1), coordenadas locales. Otros bloques intactos; no invade la carpa.
- R5 utiliza texeles oficiales del aldeano/herrero y materiales vanilla; elimina los contornos y las rampas marcadas de R4. Conserva ropa, accesorios y acentos astrales, con tintes contenidos. PNG final idéntico al modelo de Blockbench.
- Cabeza del martillo orientada longitudinalmente con giro Y=90°, de modo que golpea hacia abajo. Misma cadencia y agarre. 33 cubos conservados.
- Chispas astrales reales en el timeline: 6 turquesas + 6 moradas en el contacto a 0,9667 s, ciclo de 1,6 s, vida 0,42 s; no emisor permanente. El generador corrige la omisión del track de efectos observada en la exportación MCP.

Se mantienen estaciones cerradas, protección y recuperación de la preview. No se abre forja pública/santuario/calendario ni se implementan armaduras. Mecánicas, armas, meteorito y Sports intactos. [Fuente/procedencia](../../models_src/herrero/revision_05/README.md).

## Una prueba breve · un administrador, 20–30 s

Reconectar para descargar RP 0.1.69. `/warland_venue:menu` → Desarrollo → Herrero y campamento · Preview → Colocar delante de mí, en claro plano 7 × 7, altura libre 3.

| Orden | Resultado esperado | Resultado |
|---|---|---|
| 1 | NPC/yunque a la izquierda y atrás respecto a 0.1.68, separados de carpa y sin superponerse. | No probado |
| 2 | Texturas con acabado vanilla; comprobar rostro, ropa, botas y martillo de cerca. | No probado |
| 3 | Observar tres golpes: cabeza hacia abajo y ráfaga astral breve al contacto, sin chispas continuas. | No probado |
| 4 | Retirar preview; campamento/NPC desaparecen y suelo previo se conserva. | No probado |

Avisos exactos conservados:

- `[Venue] Preparando el campamento de bloques vanilla.`
- `[Venue] Campamento vanilla colocado: un herrero y bloques reales. Prueba visual, sin forja ni zona neutral.`
- `[Venue] Campamento retirado. Se recuperaron sus posiciones; los cambios ajenos se conservan.`

Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo, modo gráfico, texto exacto y entorno. Las 647 pruebas, cálculo de contacto y sonda BDS no prueban el render de chispas ni el aspecto del cliente. **Por validar; ningún hito Hecho.**
