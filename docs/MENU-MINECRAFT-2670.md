# Menu WARLAND y Minecraft 26.70

El cliente Windows se actualizo a 1.26.7003.0. El complemento 0.8.17
solicitaba `@minecraft/server` 2.12.0-beta, que ese motor ya no admite.
En BDS 1.26.70.3 aislado se reprodujo `requested invalid version
[2.12.0-beta]`, `failed to create context` y cero comprobaciones de scripts.
Eso impedia registrar `/warland:menu` y atender el palito.

La entrega 0.8.18 usa 2.13.0-beta y exige Minecraft 1.26.70 o posterior.
Conserva el experimento previamente autorizado; no activa experimentos
nuevos ni modifica level.dat. Las API beta siguen necesitando una revision
de compatibilidad cuando Minecraft cambia de version.

Ademas, el uso del menu se atiende en BEFORE para que las protecciones de
El Pasado o las parcelas puedan cancelar la accion del objeto sin impedir
el formulario. Nunca se cambia cancel a false. BEFORE, componente y AFTER
comparten la misma supresion de duplicados. Los cinco objetos siguen sin
food ni animacion de comer; abrir el menu no reemplaza ni consume la pila.

Solo cambian los manifiestos del BP/RP completo, menu-input.js y el reloj
de llegada respecto a 0.8.17. El completo conserva 1.370 archivos, con otros
1.366 identicos; audios,
ceniza, geometria, camaras, interfaz y estado jugable se conservan.

Validacion en un BDS desechable 1.26.70.3: carga de 204 registros y 44
comprobaciones del menu. Incluye ejecutar realmente `warland:menu` como
jugador, cinco IDs en tres modos, conservacion de la pila y uso en El Pasado
con su cancelacion intacta. ActionFormData.show se intercepta solo en la
sonda para contar solicitudes; no es prueba visual ni tactil del cliente.
No se controla Minecraft mientras el usuario juega.

El servidor persistente 19152 no se actualiza ni se inicia. La configuracion
clientValidation identifica el motor de estas pruebas; serverVersion conserva
la distribucion del servidor antiguo. No hay paridad con ese destino.

Para instalar: candidato completo, respaldo del mundo cerrado, mismos UUID,
solo packs y referencias/Shared. Nunca importar la DB de laboratorio,
repetir deltas historicas o reiniciar inventarios y progreso.

Fuentes de compatibilidad: [versionado de API](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/versioning)
y [cambios de Minecraft 26.70](https://feedback.minecraft.net/hc/en-us/articles/50315932701837-Minecraft-Bedrock-Edition-26-70-Changelog).

El recorrido completo en el motor nuevo descubrio ademas un fallo del reloj
anterior: intervalo cada dos ticks junto a t%12 y t%2 dejaba chispas/camara
inmoviles cuando la escena empezaba con la paridad opuesta. Se usa un plazo
por escena para las chispas y la cadencia existente para la camara. Se
conservan trayectoria, duracion, sincronizacion musical y presupuesto. La
prueba ejecuta ambas variantes en ticks pares/impares y confirma movimiento,
impacto y recuperacion. No se elimina ninguna asercion del recorrido nativo.

Instalado con respaldo cerrado el 08/12/2026. Auditoria final: mundo y Shared
exactos, 17 archivos no-pack identicos; export con el SHA del candidato.
101 pruebas de proyecto y sondas finales 204+44+95 y 204+87 aprobadas.
Informes privados en outputs/menu-client-2670. Confirmacion cliente pendiente.
