# Caracterización previa a P5/P6 · base 1.10.45

Preparación de pruebas, sin extracción de código ni cambio de juego. Se añaden
134 casos en `contact_characterization.mjs` y dos archivos nuevos en `fixtures/`.
El inventario y las capturas describen lo observado; no establecen reglas nuevas.

## Procedencia y ejecución

- Paquete de origen SHA-256:
  `6da5711120176e4153228fca9633b200565d1e3263fa348d6ad497ce6209c9ad`.
- `fixtures/contact_characterization_1.10.45.json`: captura única, antes de P5/P6,
  SHA-256 `b00678fafbd13fde517398f42d1b274f6dd7b912f99db362afc892f6c926badd`.
  Contiene hashes de los tres TS y sus JS de origen. La suite comprueba el hash
  del fixture; no ofrece una opción para regenerarlo.
- `fixtures/contact_inventory_1.10.45.json`: inventario estático de literales con
  ubicación y texto exacto, SHA-256
  `6b30d99b8901a8bc168eedaaf0c95db83c8cc4df5c99f82b6d5535a3da50a7fb`.
  Documenta la base; no pretende que un futuro cambio conserve números de línea.
- Node observado: `v26.13.1`. Cada caso carga los imports reales del JS mediante
  módulos VM y los enlaza con dobles explícitos. No se eliminan imports por regex.
  `Math.random()` se fija a `0.25`; la sesión observada de SoccerTouch es `99`.
- Se preservan `undefined`, `-0` y números no finitos al serializar resultados.
  Cada caso compara resultado, excepción, efectos ordenados y estado final.

Ejecutar desde la raíz del proyecto:

```sh
node tests/contact_characterization.mjs
python3 tools/run_tests.py --json /tmp/contactos-suites.json
```

El ejecutable activa `--experimental-vm-modules` cuando hace falta. Una futura
extracción con imports nuevos deberá enlazar sus módulos reales en el harness;
no se debe reemplazar la nueva matemática compartida por un doble.

## Cobertura ejecutada

| Dominio | Casos | Matrices incluidas |
| --- | ---: | --- |
| DiscPlayerContact | 46 | Alturas y radio a ambos lados del límite; tangencia; tramo cero y vertical; trayectoria rápida; inversión; umbral horizontal; propietario/deflector; empate entre capturas y prioridad del bloqueo; marcador; dummy; saque Ultimate; errores de posición, equipo y receptor. |
| SoccerFootContact | 45 | Velocidad y muestra previa; altura, radio, normal y extremos del tramo; orden de candidatos; inmunidad; ruta antigua; fuera de juego; beforeContact; dummy; caño con aire, líquido, sólido o bloque ausente; fallos de API y mensajes. |
| SoccerTouch | 36 | Caja y alturas límite; tramo cero; esquina diagonal con velocidad estable/cambiada/sin muestra; exclusión de propietario/poseedor; candidatos múltiples y orden; dummy; recuperación de caño; reglas desactivadas; revisión/época; huella corrupta; contexto; lectura y escritura fallidas. |
| Avisos de gol | 7 | Motivos y texto exacto; colores; destinatarios; diagnóstico; emisión general de respaldo y fallos de entrega. |

En una ejecución local pasaron **34/34 suites**, incluidas las 33 existentes:
4.074 s de tiempo total informado; la suite nueva tardó 0.248 s. Son observaciones
del runner en este entorno, no estimaciones del coste del juego ni una comparación
de rendimiento antes/después. También se ejecutaron individualmente las suites
existentes `disc_player_contact.mjs`, `soccer_touch.mjs` y `soccer_regression.mjs`.

Como comprobación de sensibilidad se hicieron cuatro mutaciones únicamente en
copias temporales desechables del JS. Todas fueron rechazadas por la suite:
radio del disco `1.25 → 1.250001`, altura del pie `0.65 → 0.650001`, margen de
huella `0.6 → 0.600001` y texto `§e¡Caño! → §e¡Caño cambiado!`. No se conservaron
esas copias ni se modificó el fixture.

Los 453 archivos existentes de la copia base, excluyendo dependencias instaladas,
metadatos Git y cachés Python, conservaron exactamente sus bytes. Los añadidos
están exclusivamente bajo `tests/`; ningún fixture previo se regeneró.

## Hallazgos para P5

1. `src/ultimate/DiscPlayerContact.ts:16` calcula la primera intersección de un
   cilindro. `SoccerFootContact.ts:23` proyecta sobre el tramo horizontal y
   `SoccerTouch.ts:14` usa una caja barrida. Son políticas distintas, con alturas,
   tolerancias y respuestas distintas. No hay evidencia para convertirlas en
   una única regla de contacto.
2. `SoccerFootContact.ts:23` y `SoccerTouch.ts:124` repiten exactamente la
   proyección horizontal con `length > 0.0001`, clamp y fallback `t = 1`.
   Es el candidato más acotado para una futura extracción. Los deltas y la
   longitud ya se calculan una vez por llamada: un helper no debe recalcularlos
   por actor ni introducir asignaciones adicionales. Su beneficio esperado es
   claridad; no se ha medido una mejora de rendimiento.
3. El disco selecciona el primer impacto por tiempo y favorece el bloqueo en el
   empate de `1e-7`. El contacto de pies retorna al primer candidato aceptado en
   el orden recibido, aunque otro esté antes en la trayectoria. Las capturas
   incluyen las dos permutaciones. Cambiar este orden cambiaría el juego.
4. Los tres recorridos son lineales en candidatos. Disco y pies crean dos arrays
   con `map`, un objeto por candidato y un array combinado. SoccerTouch mantiene
   un array de candidatos posibles y construye detalle diagnóstico si los hay.
   Son costes deducidos del código, sin medición de CPU/GC en Bedrock. Suprimir
   estructuras y extraer matemática serían cambios separados.
5. La esquina diagonal de SoccerTouch distingue contacto incierto según el cambio
   de velocidad. La matriz conserva incluso el resultado de la resta flotante
   al construir un cambio nominal de `0.16`; no cambia el operador ni redondea.

## Propuesta P5 acotada, todavía sin implementar

Extraer únicamente la expresión repetida que obtiene `t`, por ejemplo a
`src/core/SegmentProjection.ts`, con el contrato propuesto:

```ts
horizontalSegmentT(from: Vector3, point: Vector3,
                   dx: number, dz: number, lengthSquared: number): number
```

Su cuerpo conservaría literalmente el umbral `lengthSquared > 0.0001`, el orden
de la resta/producto/suma/división, `Math.max(0, Math.min(1, ...))` y el fallback
`1`. Se pasan referencias a los puntos y los deltas/longitud ya calculados.
No se debe pasar `point.x`, `point.z`, etc. como argumentos anticipados: eso
leería propiedades incluso cuando el tramo corto hoy evita esas lecturas.
No crea objetos ni modifica entradas. No decide contacto, altura, distancia,
equipo, autoría, orden de candidatos o mensajes. DiscPlayerContact conservaría
su intersección de cilindro completa; esta primera primitiva solo tiene dos
consumidores actuales, Foot y Touch.

La modificación futura sería un paso con la primitiva y sus dos llamadas, sin
cambiar constantes de dominio, arrays, captura de excepciones ni efectos.
Antes de ese paso falta caracterizar directamente: longitud horizontal al
cuadrado `0.0001` y sus dos lados; proyección anterior/interior/posterior al
tramo; coordenadas negativas y diagonal invertida; y getters con traza/error
para fijar qué propiedades se leen cuando el umbral evita la proyección.
Las expectativas deben proceder de la expresión original antes de extraerla.
Después, el harness deberá cargar la primitiva real junto a los módulos actuales
y conservar el fixture ya congelado. No se autoriza regenerarlo.

Beneficio estimado: una expresión de geometría en un solo lugar y un contrato
comprobable. Añade una llamada por candidato que llega a esa expresión, con
coste no medido; no se propone como mejora demostrada de CPU. Estimación de
trabajo: 2–4 horas entre pruebas específicas, extracción y revisión, más una
ronda de juego. Si esa claridad no compensa el coste, conservar la duplicación
de estas dos expresiones sigue siendo una opción válida para el usuario.

La siguiente matriz de integración todavía falta en esta suite nueva:

| Ruta | Lo fijado ahora | Ampliación antes de tocar la ruta |
| --- | --- | --- |
| Portero | Ningún caso nuevo ejecuta GoalkeeperSystem. | Portero y contacto de pie posibles en el mismo tramo; `caught`/`parried`/`goal`; beforeContact con línea anterior al portero; orden de llamadas y huella final; lanzamiento directo e inmunidad tras la parada. Fijar la secuencia real de `soccer/index.ts:149`, que procesa portero antes de pies. |
| Caño | Aire/líquido/sólido/ausente; roll igual a chance; fallo de mensaje; dummy; recuperación de huella para uno o varios candidatos. | Límites `forward` 0/3, `sideways` 0.85, `lateral` 0.3 y `until`; equipo igual/neutral/rival; primero y segundo bloque con estados distintos; caño que cruza gol o salida en el mismo tramo. Confirmar integración del retorno false de Foot con las comprobaciones posteriores de gol/salida. |
| Saque Ultimate | El doble de `pullReceiver` acepta/rechaza/falla; dummy excluido. | Receptor real según equipo, cancha, serial, generación y espacio de inventario; saque vivo/caducado; recepción en vuelo y suelo; fallo de transferencia. Enlazar UltimateFieldPlay y el tramo de UltimateModule que crea el predicado, en vez de dar por caracterizado el predicado real con un doble. |

Estas ampliaciones son condiciones para intervenir esas rutas, no evidencia de
que hoy estén defectuosas. No se añaden al mismo paso que la primitiva ni se
presentan como ya ejecutadas.

## Inventario para P6

El inventario fue obtenido del AST de TypeScript, omitiendo imports y conservando
signos y plantillas completas. Cuenta apariciones, no conceptos distintos:

| Archivo | Números | Cadenas | Plantillas |
| --- | ---: | ---: | ---: |
| DiscPlayerContact.ts | 23 | 8 | 0 |
| SoccerFootContact.ts | 37 | 6 | 0 |
| SoccerTouch.ts | 21 | 51 | 8 |

Incluye claves persistidas, tipos de contacto, razones y textos; aparecer en el
inventario no autoriza moverlos, renombrarlos ni unificarlos. Valores iguales
como `0.6`, `0.65` y `0.85` tienen usos distintos. El fixture ejecutable fija los
mensajes observados y sus destinatarios/orden; el inventario por sí solo no
demuestra cobertura de todas las ramas.

## Orden y pendientes

P5 debe limitar primero una extracción matemática, conservar el orden de las
operaciones y pasar estas pruebas antes de cualquier otra optimización. Después
corresponde la ronda mínima PC/móvil: balón bajo y caño entre dos candidatos;
disco a altura límite, captura y bloqueo de marcador; dummy receptor; saque
Ultimate; gol rechazado con y sin diagnóstico. Esa ronda no se ha realizado.
P6 viene después de P5 y de la ronda correspondiente, por dominio y sin mezclar
identidades o claves persistidas con texto de presentación. La retirada de
rutas antiguas sigue pendiente de aprobación expresa del usuario.

No se ejecutó Bedrock ni se midió rendimiento real. Los dobles no reproducen
colisiones del motor, latencia, orden real de entidades o concurrencia de APIs.
Faltan combinaciones exhaustivas y caracterización dedicada de integración con
portero, cruces de límites de campo, menús/cancelaciones/revalidación tras await y
textos fuera de estos tres módulos. Antes de extraer cualquiera de esas rutas
se deben añadir sus pruebas específicas; estas 134 capturas no las sustituyen.
