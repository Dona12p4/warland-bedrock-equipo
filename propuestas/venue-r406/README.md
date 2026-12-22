# Venue · propuesta de correcciones R406

Estos parches contienen los cambios de 41 scripts que se apartaron de la instalación 0.8.127. Se prepararon con la base integrada de Venue que estaba en uso al cerrar 0.8.126. Los archivos de esta carpeta quedan fuera de los packs activos.

| Parche | Scripts | Qué revisar |
| --- | ---: | --- |
| 01 · Grietas | 7 | Recuperación al interrumpir el evento, diario de la grieta, cofre y entrega de premios. |
| 02 · Eventos | 13 | Agenda, marcadores, operaciones de administración, permisos y menús abiertos a la vez. |
| 03 · Herrero y Forja | 6 | Disponibilidad de la visita, espacio en el inventario y validación de la compra. |
| 04 · Colosos | 10 | Alcance, obstáculos, cámara de impacto, observación, ataques y recompensas. |
| 05 · Equipo y movimiento | 5 | Salto, gancho, tótem, capa y efectos activos. |

## Integración pendiente

Los parches se leen en conjunto. La separación por temas facilita repartir la revisión. Los cinco apuntan a `packs/behavior_packs/WARLAND_Venue_BP/scripts`. La base de cada archivo se identifica por su objeto Git en la línea `index` de la diferencia.

La rama `addons-Dark` en `b11eee16` contiene una instantánea del pack distinta de la usada en la prueba. El proyecto de Venue en `addons/warland_venue` también difiere. Antes de trasladar las correcciones al TypeScript conviene contrastar estas tres dependencias en particular.

- El adaptador `bedrock/ColossusBeacon.js` que usa la guía de eventos.
- La exportación `starInView` de `core/EventStar.js`.
- La función `inspectRiftAnvilIssues` de `bedrock/RiftAnvilTransaction.js`.

Conservar las modificaciones de cada proyecto al conciliar el código. Regenerar el JavaScript desde TypeScript antes de integrar. La propuesta deja intactos los manifiestos, los paquetes y el registro de versiones.

## Reproducción sobre una copia compatible

Desde la raíz de una copia de trabajo con la base integrada, en PowerShell, comprobar los cinco parches antes de aplicarlos. Si la comprobación falla, revisar las diferencias de base y evitar aplicar parcialmente.

```powershell
$parches = Get-ChildItem -LiteralPath propuestas/venue-r406 -Filter '*.patch' | Sort-Object Name | ForEach-Object { $_.FullName }
git apply --check --index @parches
if ($LASTEXITCODE -ne 0) { throw 'La base de Venue no coincide' }
git apply --index @parches
if ($LASTEXITCODE -ne 0) { throw 'No se pudo aplicar el conjunto' }
node --test propuestas/venue-r406/umbral_mobility.mjs
```

En la copia de prueba, la aplicación reprodujo los 41 archivos esperados byte a byte, con 40 modificaciones y el nuevo `core/RiftJournal.js`. Se revisaron la sintaxis y la aplicación inversa. La prueba adjunta pasó de 5 a 24 casos correctos sobre 24. Cubre movimiento, efectos y algunos casos de combate y cámara. La validación visual en Minecraft y la prueba del proyecto TypeScript integrado quedan pendientes.
