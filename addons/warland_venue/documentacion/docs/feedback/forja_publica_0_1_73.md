# Forja pública · 0.1.73

## Evidencia de 0.1.72 y decisión

El usuario confirma que con operador funcionan nombres, encantamientos y consumo de blaze; autoriza abrir compras personales para todos. Pasa por reporte [ind]. Vídeo `evidencias/Prueba forja.mp4`, 184,4865 s: PC por interfaz [PC]; versión del cliente no visible. Muestreo general cada 15 s, ampliación del tramo de compras desde 108 s cada 3 s y captura a 178 s. Cerca: campamento/herrero, yunque, terreno y agua. Inventario preparado en creativo; compras visibles en supervivencia.

Avisos observados: `[Venue] Forja completada: Dagas de Sombra.`, `[Venue] Faltan materiales o combustible para esta forja: se requieren 2 polvos de blaze. No se ha cobrado nada.`, `[Venue] Forja completada: Lanza Astral.`, `[Venue] Forja completada: Guadaña del Vacío.`, `[Venue] Forja completada: Arco de Horizonte.` Guadaña llamada «Death», Afilado V. Al final se ven 56 polvos, 62 Luz y 59 Oscuridad; consistente con cuatro trabajos: 8 polvos, 2 Luz, 5 Oscuridad y 2 palos. No usar este muestreo para afirmar cierre de recuperación o desgaste proporcional.

## Cambio autorizado

Campamento permite seleccionar piezas propias y pagar materiales propios sin OP. Mantiene una confirmación, 2 polvos por trabajo, validación previa de encantamientos/desgaste y revalidación del inventario antes de cobrar. No se cambia el diario ni se repiten cobros antiguos. Muestras y equipo propio siguen separados. Para Dagas, si hay ingredientes completos de muestra se conserva esa prioridad; guardar muestras fuera para fabricar con ingredientes propios.

Solo operadores generan muestras y administran el campamento. No se cambian permisos globales del servidor ni se convierten jugadores en operadores. A2 permanece En desarrollo: recuperación de Player ante interrupciones/tercer estado pendiente de prueba específica.

## Comprobación breve del acceso (1 jugador sin OP)

El servidor conserva su configuración de permisos; usar un jugador miembro real, no solo ocultar el menú.

| Caso | Esperado | Resultado |
|---|---|---|
| Hablar con herrero, elegir una pieza propia con materiales y 2 polvos, confirmar | Compra sin requerir OP; una salida y un cobro, nombre/encantamientos conservados | Pasa acceso y cuatro recetas [ind][PC]; nombre/encantamientos confirmados en lote anterior con OP |
| Cancelar o intentar sin combustible suficiente | No consume; aviso de materiales/combustible citado arriba | No probado |
| Intentar acceso a Desarrollo/muestras | Sigue restringido a operadores | No probado |

No repetir toda la prueba visual de armas. Las 675 pruebas automáticas no sustituyen estas comprobaciones en cliente.

## Resultado posterior · miembro, 9 de diciembre

El usuario confirma que funciona con miembros. Sustituyó el vídeo anterior por `Prueba forja.mp4` de 37,9065 s; las capturas del anterior siguen en evidencias/0.1.73. En la grabación nueva se ve «Miembro» y `Nivel de permiso incorrecto para el comando: gamemode.`; supervivencia, campamento y cuatro ofertas. Avisos visibles: `[Venue] Forja completada: Lanza Astral.`, `[Venue] Forja completada: Guadaña del Vacío.`, `[Venue] Forja completada: Arco de Horizonte.` y `[Venue] Forja completada: Dagas de Sombra.` Las confirmaciones muestran equipo propio y 2 polvos por trabajo.

**Pasa [ind][PC]: acceso como miembro y compra de las cuatro armas.** La falta de permisos para gamemode no prueba por sí sola todos los botones administrativos de Venue. El vídeo no prueba desconexión durante escritura, conflicto de inventario, multijugador ni móvil. No se declaran estos casos Pasa.

Operador restituido en vivo a `thedarkness6859` por petición expresa; consola confirma `Opped` y permiso `operator`. No se cambió el modo supervivencia. [Capturas y metadatos](../../evidencias/0.1.73/miembro/).
