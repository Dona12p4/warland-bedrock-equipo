# Colosos · revisión del 13 de diciembre · 0.1.159

**Por validar.** [Evidencias](../../evidencias/0.1.159/README.md) · [Lectura independiente de Neon](../../evidencias/0.1.159/neon.md)

## Qué mostró Test colosos en 0.1.158

| Encuentro | Golpes recibidos por el coloso | Contactos contra jugadores | Cierre registrado a 20 ticks/s |
|---|---:|---:|---|
| Geoda | 61 | 4 | Reloj, 30 HP |
| Ciempiés | 61 | 5 | Reloj, 51 HP |
| Crustáceo | 59 | 4 | 1 HP a los 46,9 s |
| Búho | 64 | 8 | Reloj, 24 HP. Otro golpe dejó 1 HP al aterrizar |
| Gorila | 59 | 3 | 1 HP a los 38,4 s |

Neon destacó la cámara dentro de Geoda hacia 1:02, los vórtices repetidos y el aviso verde frecuente. El muestreo de imágenes no demuestra que el bono estuviera siempre activo. Al revisar el código encontré que recibir el ataque no quitaba el premio de la apertura. El Búho registró nueve vórtices, tres picados y cero andanadas. Su discrepancia de vida tenía una explicación adicional al posible desfase del registro. Durante la retirada todavía aceptaba impactos.

## Cambios para el ensayo 2.0

- En fase II, quien recibe el ataque pierde la bonificación de esa apertura. Sigue pudiendo golpear. Cada compañero conserva su propia oportunidad. Se distinguen intentos de golpes aceptados en el diagnóstico. El recuento por animación no identifica inequívocamente un proyectil tardío.
- El Búho puede remontar en diagonal tras el vórtice y lanzar plumas si mantiene un objetivo visible a más de cinco bloques. Se cierra la recepción de daño al vencer el reloj del duelo.
- Gorila y Crustáceo aumentan el paso de recolocación ×1,75 durante 12 ticks ante golpes cercanos repetidos. Geoda puede retroceder ante un atacante a menos de 2,75 bloques si el terreno lo permite. Sigue siendo posible entrar en el modelo.
- Se conserva el daño base, el botín y el tamaño de las zonas de impacto. La barra de acción limpia el texto vencido con un espacio. Comprobar el resultado visual en cliente.

## Una grabación · Desarrollo → Prueba de 1 minuto · 2.0

| Caso | Qué comprobar | Resultado |
|---|---|---|
| Búho [ind] | Tras «FASE II» mantener línea de visión. Buscar remontada y plumas. Seguir golpeando al vencer el minuto y comprobar que la vida no baja | No probado |
| Gorila o Crustáceo [ind] | Repetir golpes cerca. Comparar dejarse alcanzar y esquivar el siguiente ataque. Solo al esquivar debe aparecer «Contraataca ahora · +25 %» en fase II, en solitario | No probado |
| Geoda [ind] | En terreno despejado acercarse al hocico en fase II. Observar retroceso y cámara. Probar cabeza y parte trasera | No probado |
| Opcional [multi] | Uno recibe el ataque y otro esquiva. Comprobar «Contraataca ahora» para el segundo | No probado |

Anotar dispositivo, versión, equipo, obstáculos, segundo y texto exacto. Usar Pasa / Falla / Rechazo conservador / No probado.
