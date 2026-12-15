# Revisión visual corta · Venue 0.1.3

**No probado por el usuario.** Basta un vídeo del impacto y tus comentarios; no repetir minado, inventario ni el lote completo anterior. Esta revisión no cierra esos casos pendientes.

1. Entrar y aceptar los recursos 0.1.3. Mantener Presentación V2 y Cámara ON; autorizar la cámara en Desarrollo. Usar parcela válida y despejada de criaturas/objetos, observando a **15–30 bloques** del centro.
2. Grabar con sonido desde antes de iniciar hasta unos diez segundos después del impacto. Dejar terminar el relevo y mover la vista y al jugador para mostrar si recuperó su perspectiva.
3. Comentar: estela visible, explosión audible, transición menos brusca y regreso de cámara. El menú principal debe mostrar solo acciones disponibles; Ensayo sigue en Desarrollo.

Si la vista queda fija: ejecutar **`/warland_venue:camara`** y conservar ese tramo en el vídeo. El comando solo devuelve tu vista; no cancela el meteorito ni cambia inventario.

| Comprobación, en la misma grabación | Resultado |
|---|---|
| Estela de humo/chispas durante caída | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| Explosión del contacto y balance sonoro | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| Disolución hacia bloques sin salto molesto | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| Regreso a mi cámara tras relevo; menú comprensible | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |

Avisos nuevos exactos:

- `[Venue] Devolviendo tu cámara al jugador…`
- `[Venue] Regreso de cámara enviado. Si la vista sigue fija, usa /warland_venue:camara.`
- Si falla el envío: `[Venue] No se pudo devolver tu cámara. Usa /warland_venue:camara para reintentar.`
- Si cambia el evento con un menú abierto: `[Venue] El evento cambió mientras el menú estaba abierto. Vuelve a abrirlo.`

El aviso de regreso informa el envío al motor: comprueba la perspectiva con movimiento, no solo el texto. C02 por ocupación y las restricciones de terreno siguen vigentes; su cambio está aplazado.

```text
Fecha / jugador(es) / dispositivo / versión de Bedrock:
Centro y posición al iniciar / qué había cerca:
Vídeo / texto EXACTO de avisos:
Qué mejoró / qué sigue mal / resultado de cada punto:
[ind] [multi] [PC] [móvil] (solo lo que corresponda):
```
