# Revisión visual de Armas · 0.1.34

03/12/2026. Archivo actualizado14:14, duración16,9065s. [Fuente identificada](../../evidencias/0.1.34/feedback_usuario/fuente.json). Se revisan los primeros13s de juego; el final cambia al escritorio. Dispositivo/versión exacta del cliente: por confirmar.

## Observaciones, sin aceptación inferida

- Guadaña FP conserva textura y volumen; en las muestras revisadas no aparecen los huecos laterales que tenía Lanza ni una inversión de la hoja.
- Entre5–8s se ven golpes contra comerciante/llamas, reacción de daño y retorno a la pose de reposo. No se observa un salto persistente de agarre en esa secuencia. No acredita valores de daño, habilidades ni cooldowns.
- En [fotograma3s](../../evidencias/0.1.34/feedback_usuario/guadana_fp_03s.jpg), el mango continúa inclinado hacia el centro de pantalla. El cálculo del preset no reprodujo totalmente la orientación del cliente; no quedó estrictamente vertical.
- Lanza reaparece brevemente aproximadamente10s, sin un defecto nuevo evidente. Conserva la aceptación visual anterior del usuario; no se amplía a otros casos.
- Lluvia/agua/vegetación, comerciante y llamas cercanos. No se identifica aviso de error en las muestras revisadas.

[Secuencia de golpes](../../evidencias/0.1.34/feedback_usuario/golpes_05_a_08s.jpg). Estado **Por validar**, sin nuevo Pasa/Hecho atribuido al usuario. Recomendación si se mantiene el objetivo de mango vertical: ajuste fino exclusivo FP, contrastado con esta captura; no modificar Lanza ni Guadaña TP. Esta revisión no cambia código, paquete ni servidor.

## Ajuste autorizado e integrado · 0.1.35

El usuario autoriza el ajuste fino y pide abordar después animaciones de Guadaña y partículas/animaciones de las habilidades de ambas armas. Se aplica únicamente FP140→153°X. La estimación desde captura y sus límites se documentan en [R8](../../models_src/items/weapons/revision_08/README.md). Un ayudante revisa datos/encuadre; coordinador modifica/exporta con MCP, integra y verifica.491pruebas pasan. La nueva pose sigue **Por validar**.

**Única prueba:** una persona,20–30s, Guadaña existente y recursos0.1.35 descargados. Mirarla en primera persona en reposo, caminar unos pasos y golpear. Esperado: mango más derecho, cabeza dentro de pantalla y retorno natural a reposo. No repetir forja ni probar de nuevo toda la Lanza.

Resultado: [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado. Registrar dispositivo, versión/FOV si se conoce, modo gráfico, qué había cerca y texto exacto de cualquier aviso; no hay avisos nuevos. No se inicia el siguiente trabajo hasta cerrar este ajuste con el usuario.
