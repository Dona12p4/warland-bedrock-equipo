# Guía del generador de giro

`tools/giro/` renderiza N vistas giratorias de un modelo de cubos (proyección oblicua, sin perspectiva), arma el atlas PNG y escribe el fragmento JSON UI que lo anima. Sirve para cualquier addon; Hogar es solo el ejemplo de referencia. Es aproximado: no valida el cliente.

## Tres entradas

### 1. API

```js
import { generarGiro } from './tools/giro/giro.mjs';
const r = generarGiro({ elements, textura: { ancho, alto, rgba }, espacio: 'mi_addon', prefijo: 'giro_mesa', fija: true });
// r.atlasPng, r.fijaPng, r.fragmento, r.informe, r.vistas
```

Los `elements` llegan preparados (cubos Bedrock con `from`, `to`, `origin`, `rotation`, `inflate`, `faces`). La textura debe medir igual que la `resolution` del modelo: no se escalan UV ni hay parámetro `resolucion`. Las caras con `texture` null o false se ignoran. Defectos: `vistas 32`, `columnas 8`, `fotograma 192`, `supermuestreo 2`, `inclinacion .43`, `margen .84`, `duracion .16`; `vistas` debe ser múltiplo de `columnas`.

### 2. CLI con config

`npm run giro -- ruta/config.giro.json`. Las rutas del config son relativas al propio config. Con `npm run giro -- -` el config se lee de stdin y las rutas cuelgan del directorio actual (así un script de otro lenguaje construye los `elements` y obtiene atlas y fragmento).

```json
{
  "raiz": "..",
  "salida": "addon/RP/textures/ui/mi_addon/giros",
  "espacio": "mi_addon",
  "prefijo": "giro",
  "fija": true,
  "encuadre": "estable",
  "variantes": [
    { "id": "mesa", "modelo": "modelos/mesa.bbmodel", "quitar_cubos": ["cloth_"], "azimut_inicial": -2.54 }
  ]
}
```

Comunes opcionales: `vistas`, `columnas`, `fotograma`, `supermuestreo`, `margen`, `encuadre`, `pivote` (`[x, z]`), `espacio`, `prefijo`. Por variante, exactamente uno de `modelo` (`.bbmodel`; solo se leen `elements`, `resolution` y la textura incrustada; se omiten con aviso los elementos que no son cubos y falla si una cara usa otra textura que la 0: «varias texturas no soportadas en v1») o `elements` en línea con `textura: {ancho, rgba_base64}` (el alto sale de la longitud). Además `id`, `textura` (PNG que sustituye a la incrustada), `quitar_cubos` (prefijos de nombre a omitir) y `azimut_inicial` (radianes). Salida por variante: `<id>.png`, `fija_<id>.png` (solo con `fija`) y `<id>.giro.json` (solo si hay `espacio` y `prefijo`). Validación y render ocurren en memoria antes de escribir: una variante que falla por validación o render no deja nada; un fallo de disco durante la escritura sí puede dejar archivos a medias. Dos variantes no pueden escribir el mismo archivo (p. ej. `a` con `fija` y `fija_a`). `raiz` no debe ser una carpeta de pack instalado. Imprime un informe JSON (incluye `comparacion` del fragmento frente al atlas) con `escala_estable`, `escala_hogar`, `factor_escala`, `ms_por_vista` y `limitaciones`.

Rutas de salida: se rechaza lo que cae bajo `<raiz>/INSTALLED_REL` (packs instalados, ver `tools/drift.mjs`), fuera de la raíz, con `..`, o con un symlink que escapa. El RP de trabajo del addon se admite.

### 3. stdin (compatible con `hogar_render.cjs`)

`node tools/giro/cli.mjs <lado>` lee de stdin un array JSON de `{elements, width, rgba (base64), angle?}` y escribe en stdout, por variante, 32 vistas RGBA crudas de `lado*lado*4` bytes, en modo de encuadre `hogar`. `angle` por defecto `-2.54`; el alto de la textura sale de `rgba.length/4/width`. No arma atlas ni PNG: `lado` debe ser un entero con 1 ≤ lado ≤ 1024 (único tope); `angle`, si se da, un número finito.

## Encuadre

- `estable` (defecto): un marco por vista con escala común a todas, calculada sobre el cilindro del modelo (radio máximo en XZ desde el `pivote`; si no se da, el centro de la caja XZ). El objeto gira sin saltos de tamaño ni de centro.
- `hogar`: centra la caja proyectada de cada vista, con escala común `lado*margen / max(extensión de las N vistas)`. Solo por compatibilidad con el método de Hogar.

Cambio de escala: `estable` suele dar una escala distinta de `hogar`. El informe trae `escala_estable`, `escala_hogar` y `factor_escala` (estable/hogar); un factor < 1 indica que el objeto se verá algo más pequeño.

## Topes y casos límite

- Render ≤ 1024 px por lado (`fotograma * supermuestreo`); atlas ≤ 4096 px por lado. Los errores dan valor y límite.
- Sin caras con textura: cuadros y atlas transparentes (el informe lo dice). Con caras y extensión 0: error.
- Alfa por umbral (< 128 se descarta); el resto sale opaco. Los bordes de la reducción 2× pueden ser semitransparentes: no se promete «sin halos».
- Determinista: mismas entradas, mismos bytes (atado al zlib del Node usado).

## Fragmento JSON UI

`<id>.giro.json` trae `animaciones` (`<prefijo>_0` a `<prefijo>_N-1`, cada una `anim_type uv` con `from`/`to` por celda, `duration` y `next` hacia `@<espacio>.<prefijo>_<i+1>`) y `control` (`uv`, `uv_size`, `keep_ratio false`, `disable_anim_fast_forward true`). `espacio` y `prefijo` no pueden estar vacíos ni contener `/`, `..` ni `.`. El addon fusiona ese fragmento en su propio archivo UI y añade `type`, posición y `#texture`; el generador no toca `_ui_defs`.

## Límites

Sin perspectiva, sin alfa real, sin luz de juego (solo pesos por cara configurables; defectos de Hogar). El simulador ignora `disable_anim_fast_forward`. Salida aproximada; no sustituye probar en el cliente.
