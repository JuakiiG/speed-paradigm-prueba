# Revisión T-10 · ronda 4 · 2026-11-30
**Veredicto**: APROBADO (sin hallazgos B ni M; sin menores nuevos; m2 sigue como observación)
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas · Supabase local: en marcha · HTTP: `next build` + `next start -p 3300 -H 127.0.0.1` del árbol entregado, y una copia con una mutación de `page.tsx`

Tandas de `npm run verify` (hora al inicio y al final; últimas líneas no vacías):
- Tanda 1: fin 20:16:46 (el inicio no quedó registrado; ver `scratchpad/t10-testing-r4/verify-1.log`). `LIMPIO`. `Test Files  48 passed (48)`, `Tests  443 passed (443)`.
- Tanda 2: 20:16:53 → 20:18:36. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  443 passed (443)`.
- Tanda 3: 20:18:42 → 20:20:26. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  443 passed (443)`.

Alcance de la entrega: la sección «Pendientes» completa pasa a `src/app/(panel)/reservas/seccion-pendientes.tsx` (`SeccionPendientes`, cliente, dueño de `ID_SECCION_PENDIENTES`, de `<section aria-labelledby>`, del `<h2 tabIndex={-1}>` y del foco tras «Cerrar»). `page.tsx` solo le pasa `result` y la acción. `pendientes-titulo.tsx` desaparece. `tests/unit/pending-reservations.test.tsx` recibe el prop nuevo `enfocarEncabezado` (sus aserciones no cambian). Sin cambios en migraciones, `package.json` ni la capa de datos.

## Hallazgos
Ninguno de gravedad B ni M.

## Ronda anterior (`docs/revisiones/T-10-ronda-3.md`)
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H2 · TST-01 · M (Q6 y Q7 del encabezado no detectadas) | **Cerrado** | Mutaciones sobre el componente real `seccion-pendientes.tsx` (copia del scratchpad, `vitest run` sobre `tests/unit/avisos-reservas.test.tsx` y `tests/unit/pending-reservations.test.tsx`): **Q6** (el componente no pinta el encabezado) → `Tests  4 failed` de 11, incluidas las dos de «Cerrar» y la de región; **Q7** (`<section>` sustituido por `<div>`, sin región) → `Tests  2 failed | 9 passed (11)`. **Q12** (page.tsx no renderiza la sección; sustituida por un `<section>` escrito a mano) → no es una prueba unitaria, lo detecta la medición HTTP: `FALLO … seccion=false encabezado=AUSENTE`, `TOTAL 3 comprobaciones, 3 fallos`. |
| m1 · UX-01 · `aria-labelledby` sin nombre accesible | **Cerrado** | Mutación Q9 (`aria-labelledby="otro"` en la sección) → `× the section is a region named by its own heading (accessible name)`, `Tests  2 failed | 9 passed (11)`. |
| m2 · `console.error` en `readReservationName` | Sin cambios (observación) | Solo registra el código. No bloquea. |

## Mutaciones propias (ronda 4)
Copia del proyecto en `scratchpad\t10-testing-r4\app` (fuentes copiadas; `node_modules` copiado de verdad, porque el enlace por unión no lo acepta Turbopack). Cada mutación se aplicó a la copia y se revirtió desde el árbol principal.

| Id | Mutación | Resultado |
|---|---|---|
| Q3 | sin `tabIndex={-1}` en el encabezado | `Tests  3 failed | 6 passed (9)` (avisos) — detectada |
| Q4 | `id="pendientes-x"` solo en el encabezado | `Tests  2 failed | 9 passed (11)` — detectada (región) |
| Q6 | el componente no pinta encabezado | detectada: 4 pruebas fallan |
| Q7 | `<section>` pasa a `<div>` | detectada: 2 pruebas fallan |
| Q9 | `aria-labelledby="otro"` | detectada: 2 pruebas fallan |
| Q10 | la lista no enfoca el encabezado (`enfocarEncabezado();` → `void 0;`) | detectada: las dos de «Cerrar» |
| Q11 | el encabezado sin `ref` | detectada: las dos de «Cerrar» |
| Q12 | `page.tsx` no usa `SeccionPendientes` | no detectada por pruebas unitarias (esperado, fuera de alcance); **detectada por HTTP** (ver arriba) |

## Medición HTTP (mía; `scratchpad/t10-testing-r4/`)
- **Sección servida** (`ssr-seccion.mjs`): lista vacía → `<section aria-labelledby="pendientes">` con `<h2 id="pendientes" tabindex="-1">Pendientes</h2>`; con reservas → la misma sección y la fila del producto dentro. `TOTAL 3 comprobaciones, 0 fallos`.
- **Regresión de las rondas 1 a 3** (`medicion.mjs`, las 24 comprobaciones, nativo y JS): `TOTAL 24 comprobaciones, 0 fallos`. Incluye, en JS (Next-Action + `encodeReply`): S2.1 a S2.3 y S4.4 y S4.5; en nativo: S0 a S5. Las dos comprobaciones con JS que antes Develop no pudo hacer aquí sí se hacen.
- Servidor parado por PID (`pid-3300.txt`); el puerto 3300 queda libre (`3300 libre`).

## Intentos de rotura que no encontraron nada
- Foco al primer botón, foco sin destino, encabezado sin `tabIndex`, encabezado sin `ref`, región con nombre equivocado: todos detectados (ver mutaciones).
- Página sin sección (Q12): detectada por HTTP.
- Mutación de la constante `ID_SECCION_PENDIENTES` que cambia `id` y `aria-labelledby` juntos: no es una falla (coherente); no se reporta.

## No probado
- **Contorno del foco en Chrome** tras «Cerrar» con el teclado (`:focus-visible`): requiere navegador. No probado.
- **Foco real en navegador** tras «Cerrar»: no probado en navegador; por código y por pruebas unitarias sí.
- **Recorrido sin JavaScript en un navegador**: no probado (medido por HTTP).
- **Q12 como mutación roja de `page.tsx` contra HTTP**: hecha (copia, build y servidor propios). Lo que Develop no hizo, sí.
- Limpieza: servidor de la copia y del árbol principal parados por PID; ningún proceso escucha en 3300. La copia `scratchpad\t10-testing-r4\app` queda en el scratchpad (copia real, sin enlaces). `git status` del árbol principal: solo los ficheros de las rondas anteriores y los informes de Testing; sin cambios de código por mi parte.
