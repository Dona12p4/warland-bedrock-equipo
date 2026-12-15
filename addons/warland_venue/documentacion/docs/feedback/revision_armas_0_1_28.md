# Revisión de armas 0.1.28 → corrección 0.1.29

3 de diciembre de 2026. Alcance autorizado: agarre/animaciones vanilla, repetición de muestras y eliminación de restricciones de objetivos propias de las armas. No se añaden Arco/Dagas ni reglas regionales nuevas.

## Evidencia y causas

Se revisaron fotogramas de `Primeras impresiones.mp4` (104,283 s) y `Repeticion.mp4` (216,117 s). [Contactos visuales](../../evidencias/0.1.29/revision_videos/). Audio y cadencia exacta no evaluados con estas láminas.

| Observación | Resultado anterior | Causa comprobada / límite |
|---|---|---|
| Conversión de las dos muestras en el Herrero | Pasa [ind] para conversión visible | No acredita desgaste/encantamientos/reconexión ni recuperación abrupta. |
| Cabeza de lanza junto a cámara; guadaña con pose de asta | Falla, vídeo y reporte | Lanza reutilizaba el icono como textura de entidad pese a diagonales vanilla opuestas. Guadaña tenía attachable derivado de lanza. |
| No poder atacar objetivos de la prueba | Falla, reporte y vídeo | El filtro de laboratorio rechazaba animales no hostiles, mascotas y jugadores. No demuestra un fallo del motor para todo objetivo. |
| Borrar inventario no permite recibir otro kit | Falla, reproducido en adaptador | Recibo permanente de entrega independiente del inventario. El mensaje confundía historial con posesión actual. |

Dispositivo de estos dos vídeos no confirmado; no se hereda la etiqueta PC de vídeos anteriores. No se declara ninguna corrección validada por el jugador.

## Decisiones vigentes y cambios

La instrucción posterior «poder atacar todo quita esa restricción» reemplaza la exclusión anterior de mascotas/jugadores y la lista de hostiles. Se retira el interceptor de daño específico de armas. Golpes nativos siguen las reglas generales de Minecraft/servidor. Las activas usan un filtro compartido sin distinguir especies o domesticación: comprueban validez, dimensión, propio jugador y protecciones generales conocidas (cámara, ámbito del meteorito, Herrero, PvP del mundo, Creativo/Espectador). No se cambian gamerules ni se abre una región nueva. Los efectos de otros addons no constituyen una API de protección universal; convivencia sigue pendiente.

La lanza usa siluetas vanilla distintas para icono16 y entidad32, con retexturizado astral R2. Geometría y animaciones nativas permanecen, con identificadores propios. Guadaña conserva textura R1 y usa `hand_equipped` y swing vanilla; se retiran únicamente sus cuatro recursos de attachable anteriores. [Fuentes oficiales, hashes y diagnóstico](../../models_src/items/weapons/revision_02/README.md). Apariencia y controles reales requieren cliente.

«Repetir muestras» aparece tras una entrega completada. Confirmar entrega un kit nuevo en cuatro huecos, conserva objetos anteriores y archiva el recibo anterior. Revalida permisos, cámara, espacio, evento/búsqueda y recibo. Doble confirmación antigua no duplica; un recibo parcial/corrupto o forja pendiente sigue bloqueado. No basta vaciar inventario para resolver una operación incierta. La forja sigue aceptando solo muestras marcadas mientras recuperación abrupta con inventario personal esté pendiente.

## Comprobación y siguiente lote

Caracterización previa del guard general de Venue, regresiones del combate y repetición de muestras, enlace/alfas de recursos y sonda BDS aislada con reinicio. [Evidencia de entrega](../../evidencias/0.1.29/README.md). No prueban agarre, cadencia, daño real de Player ni controles móviles.

Una sesión con el [guion A actualizado](../pruebas/PRUEBA_ARMAS_A.md): repetir kit, forjar, comparar ambas armas con sus bases vanilla contra animales/hostiles, probar activas y comprobar persistencia. Segundo jugador solo para el tramo PvP/protecciones. Estados: A1/A3–A6 Por validar; A2 En desarrollo. Ningún hito Hecho.
