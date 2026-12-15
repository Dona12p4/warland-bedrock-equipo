# Herrero y campamento · prueba visual 0.1.66

**Arte R1 aprobado por el usuario. Integración en Bedrock: Por validar.** Un jugador, aproximadamente 30–45 s una vez localizado un claro. No hace falta meteorito, materiales ni otro jugador. Armaduras fuera de alcance.

Entrar de nuevo para descargar el RP 0.1.66. Estar de pie sobre tierra, césped o piedra, mirando hacia un claro plano de 7 × 7 bloques a unos 7 bloques de distancia. Abrir `/warland_venue:menu` → **Desarrollo** → **Herrero y campamento · Preview** → **Colocar delante de mí**.

La maqueta es atravesable: se revisa apariencia, no colisiones ni forja. No hay zona neutral, recetas, cupos ni pérdida/entrega de inventario. No sustituye terreno. El laboratorio de muestras anterior conserva su menú.

| Orden | Caso | Esperado | Resultado |
|---|---|---|---|
| 1 | Colocar y acercarse | Un campamento y un herrero visibles, escala coherente; lona, delantal y acentos similares a la preview. | No probado |
| 2 | Rodear y mirar espalda/entrada | Sin caras negras/invisibles, NPC bien situado respecto al yunque y sin suelo artificial. | No probado |
| 3 | Observar dos golpes de martillo | Preparación, contacto y recuperación suaves; chispas breves junto al yunque. Sin segundo martillo visible en la espalda mientras trabaja. | No probado |
| 4 | Desarrollo → Preview → Retirar preview | Desaparecen ambas piezas; terreno e inventario iguales. | No probado |

Resultados: **Pasa / Falla / Rechazo conservador / No probado**, añadiendo dispositivo, versión, modo gráfico, lo que había cerca y texto exacto si aparece un aviso. Un vídeo de este recorrido basta para la revisión visual. El reinicio y el rechazo de cofres ya tienen ensayo BDS; no hace falta repetirlos para esta revisión de aspecto.

## Avisos exactos

- Colocación: `[Venue] Herrero y campamento colocados. Es una prueba visual, sin forja ni zona neutral.`
- Retirada: `[Venue] Preview retirada. No se modificaron bloques ni inventario.`
- Sitio inadecuado/descargado: `[Venue] La preview necesita un claro plano de 7 × 7 con 3 bloques de altura libres. No se despeja ni se aplana el terreno.`
- Escena ya activa: `[Venue] Ya hay una preview del herrero. Retírala antes de colocar otra.`
- Meteorito activo/búsqueda: `[Venue] Termina el meteorito o su búsqueda antes de colocar la preview del herrero.`
- Dimensión: `[Venue] Coloca la preview del herrero en el Overworld.`
- Creación incompleta: `[Venue] No se pudo colocar la preview completa. Se retirarán sus piezas al cargar; no se modificó el terreno.`

## Evidencia técnica y límites

Build: 85 JSON/196 archivos. 5 archivos existentes cambian (manifiestos, versión, arranque y menú); 177 se conservan idénticos y 14 son nuevos. Las armas, sus texturas/animaciones y el meteorito permanecen intactos. [Diferencias](../../evidencias/0.1.66/diferencias.json).

Ensayo aislado BDS: dos entidades, rechazo de duplicado, cofre con tres diamantes preservado, daño bloqueado, retirada de escena incompleta/manual, 196 bloques sin cambios y retirada tras reinicio. No comprueba el aspecto de BP/RP en un cliente. [Preparación](../../evidencias/0.1.66/bds_smith_prepare_pass.log) · [Recarga](../../evidencias/0.1.66/bds_smith_reload_pass.log).

## Resultado del usuario

Pendiente. No declarar Hecho ni considerar validadas la forja pública, la zona neutral o las armaduras.
