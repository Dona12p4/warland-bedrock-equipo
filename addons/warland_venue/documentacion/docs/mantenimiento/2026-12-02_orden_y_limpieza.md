# Reorganización y limpieza · 2 de diciembre de 2026

[Inicio](../../README.md) · [Archivo documental](../README.md) · [Registro detallado](2026-12-02_orden_y_limpieza.json).

Solicitado por el usuario para facilitar la navegación. **No cambia la versión 0.1.11, sus mecánicas ni su estado Por validar.**

## Organización

- La raíz pasa de 35 documentos Markdown mezclados a 8: índice, plan, historial, changelog, funciones, guion actual, diseño base y diseño de la última actualización.
- 28 documentos se trasladan a `docs/disenos/`, `docs/pruebas/`, `docs/decisiones/` y `docs/feedback/`. Se ajustan sus enlaces y los enlaces que apuntaban a ellos.
- Las propuestas `propuesta_y_respuestas_meteorito_warland_3.md` y `propuesta_y_respuestas_meteorito_warland_3 (1).md` tienen contenido distinto. Se conservan como `propuesta_inicial.md` y `respuestas_del_usuario.md`, respectivamente. No se fusionan ni se inventa una aprobación.
- Índices para evidencias, vistas, modelos, referencias y paquetes. El README técnico se actualiza de 0.1.10 a 0.1.11; las vistas R6 distinguen atlas aprobado, cuerpo comparativo rechazado e integración actual.
- Los resultados históricos se conservan. El changelog y el historial mantienen sus nombres y rutas; el guion vigente también permanece en la raíz.

## Archivos retirados

**807 archivos, 66.499.324 bytes (63,42 MiB):** 719 fotogramas intermedios de R1–R3 y 88 archivos de caché de pruebas/Python. Se conservan los dos fotogramas usados como portadas del visor R3.

Los vídeos finales, las láminas de revisión, las fuentes y los generadores permanecen. Los scripts de entrega de vistas requieren regenerar su secuencia de fotogramas antes de volver a ejecutarse; los generadores antiguos no deben ejecutarse sobre las fuentes aprobadas actuales. `.test/` se regenera con `npm test`, sin borrar `tests/` ni los scripts del BP.

No se eliminan vídeos originales del usuario, referencias, modelos, logs/resultados de pruebas, paquetes publicados, instalaciones ni respaldos del mundo. El volumen principal de `evidencias/` son grabaciones originales, no caché.

El JSON enlazado registra cada traslado y cada archivo eliminado con su tamaño y SHA-256. La comprobación de enlaces y las huellas de los archivos conservados quedan registradas allí al cierre. No se repite la suite de juego por cambios exclusivamente documentales.

## Cierre comprobado

111 documentos/visores revisados y 793 enlaces locales comprobados: cero enlaces rotos. Las huellas de 2.123 archivos protegidos coinciden con el inventario previo, incluidos código, recursos compilados, modelos, paquetes, grabaciones, resultados y Sports. El servidor permanece activo; no se generó ni instaló otra versión.
