# Venue · ruta oficial y controles · 0.1.13

[Inicio](../../README.md) · [Formación conservada de 0.1.12](diseno_relevo_0_1_12.md)

Autorización del usuario, 02/12/2026: «Quiero que esta ultima version sea la oficial, elimina interruptores inncesarios para simplificar todo». Sustituye la obligación anterior de conservar visibles los respaldos de este lote. No se pide otra aprobación para ejecutar esta simplificación.

Se retiran de Desarrollo y de los valores anunciados por `/warland_venue:ajuste`: Excavación controlada, Terreno adaptable, Cráter adaptable, Formación al impacto, Despeje al paso y Relevo fluido. Su comportamiento completo queda incorporado a los nuevos impactos. Un ajuste OFF guardado de esas variantes se convierte al oficial al cargar; Evento, Duración reducida, Cámara, Empuje y Diagnóstico conservan su preferencia.

Menú y comandos comparten una lista de cinco controles. `setFlag` también rechaza las claves retiradas: «[Venue] Ese ajuste ya forma parte del meteorito oficial y no se puede cambiar.». Estado y autorización de parcela explican el comportamiento actual sin listas de versiones ni instrucciones para habilitar excavación.

Los campos antiguos y sus rutas de recuperación permanecen internos: no se transforma un evento ya guardado ni su plan de celdas. Los paquetes publicados siguen inmutables. Esta entrega no cambia geometría, textura, trayectoria, cámara, daño, mineral ni presupuesto del terreno respecto a 0.1.12. No habilita producción/PvP ni declara Hecho un hito.

Comprobación: migración de ajustes OFF conservando un evento sellado y preferencias, nuevo inicio con esquema 4, rechazo de claves retiradas, botones/acciones y registro de comandos. Prueba nativa administrativa aislada sin lanzar impactos; no repetir el lote destructivo porque la mecánica permanece igual. La oficialización es la decisión del usuario, no una validación inferida de la automatización.
