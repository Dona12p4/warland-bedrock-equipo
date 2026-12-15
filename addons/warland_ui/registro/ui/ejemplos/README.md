# Ejemplos de transiciones

`animaciones.ejemplo.json` trae cuatro animaciones de JSON UI listas para copiar. Son **ejemplos**:
el generador (`npm run ui`) nunca lee esta carpeta y **nada se aplica por defecto**. Una pieza solo se
anima si su descripción lo pide con `anim`.

| Nombre | Qué hace |
|---|---|
| `apertura` | La pieza entra deslizándose 12 px hacia arriba (`offset`). |
| `giro_pagina_salida` → `giro_pagina_entrada` | Cadena con `next`: la anchura se estrecha hasta 0 y vuelve a ensancharse, como al pasar una página (`size`). |
| `aparicion` | Fundido de transparente a opaco (`alpha`). |

Una animación de JSON UI tiene un solo `anim_type`. Para que la pieza entre deslizándose y con fundido a
la vez, referencie las dos: `"anim": ["apertura", "aparicion"]`.

## Cómo usarlas

1. Copie las animaciones que quiera al objeto `animations` de **su** descripción (`<interfaz>.ui.json`).
   Si una tiene `next`, copie también la animación a la que apunta.
2. Referéncielas desde una pieza con `anim`, por nombre o en lista:

   ```json
   "animations": {
     "aparicion": {"anim_type": "alpha", "duration": 0.3, "from": 0, "to": 1, "easing": "linear"}
   },
   "tree": {"type": "page", "id": "hoja", "anim": "aparicion", "...": "..."}
   ```

3. Retoque los valores a su gusto: `duration` (segundos), `from` y `to` (valores de inicio y fin) y
   `easing` (`linear`, `in_quad`, `out_quad`, `in_out_sine`…). Los valores de partida son arbitrarios.

El generador las copia tal cual bajo su namespace (`<ns>_<nombre>`) y prefija las referencias
(`@<ns>.<ns>_<nombre>`, también en `next`). Si ninguna pieza usa `anim` y `animations` está vacío o no
existe, la salida no contiene ninguna animación.
