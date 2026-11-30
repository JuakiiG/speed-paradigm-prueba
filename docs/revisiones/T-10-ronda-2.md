# Revisión T-10 · ronda 2 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas · Supabase local: en marcha · HTTP: `next build` + `next start -p 3300 -H 127.0.0.1` del árbol entregado

Tandas de `npm run verify` (hora al inicio y al final; últimas líneas no vacías):
- Tanda 1: 19:41:24 → 19:43:01. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  440 passed (440)`.
- Tanda 2: 19:43:08 → 19:44:45. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  440 passed (440)`.
- Tanda 3: 19:44:53 → 19:46:31. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  440 passed (440)`.

Alcance de la ronda: `src/app/(panel)/reservas/pending-reservations.tsx` (`cerrarAviso`: `flushSync` y foco a `#pendientes`), `src/app/(panel)/reservas/page.tsx` (encabezado con `tabIndex={-1}` y contorno), `tests/unit/avisos-reservas.test.tsx` (criterio 7, dos pruebas), `tests/db/avisos-reservas.test.ts` (m1). Sin cambios en migraciones ni en `package.json`.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | TST-01 (criterio 7 de T-10) | M | `tests/unit/avisos-reservas.test.tsx` no renderiza la página: el componente `Screen` del propio test reproduce el encabezado `<h2 id="pendientes" tabIndex={-1}>` (comentario «Mirrors the page»). Mutaciones en el worktree temporal, con `vitest run` sobre `tests/unit/avisos-reservas.test.tsx` y `tests/unit/aviso-cerrable.test.tsx`: **Q3** (se quita `tabIndex={-1}` del `<h2>` de `page.tsx`) → `Test Files  2 passed (2)`, `Tests  8 passed (8)`; **Q4** (el `id` del `<h2>` de `page.tsx` pasa a `pendientes-x`) → `Test Files  2 passed (2)`, `Tests  8 passed (8)`. Con Q3 o Q4, en el navegador el `focus()` no tiene destino y el foco cae en `<body>`: justo lo que el criterio 7 prohíbe. Las pruebas siguen en verde. Lo que sí detectan Q1 (foco al primer botón «Confirmar») y Q2 (sin foco): `Tests  2 failed | 4 passed (6)` en ambas. | Que la prueba del criterio 7 use el encabezado **real** de `page.tsx`: por ejemplo, extraer el encabezado «Pendientes» a un componente que importen `page.tsx` y la prueba, o una prueba que lea el marcado de `page.tsx`. Debe fallar con Q3 y con Q4 (roja obligatoria; se ve en la salida). |

## Ronda anterior (`docs/revisiones/T-10-ronda-1.md`)
| Hallazgo | Estado | Evidencia |
|---|---|---|
| m1 · falta prueba de una reserva **confirmada** de la otra tienda | **Cerrado** | `tests/db/avisos-reservas.test.ts`: «another shop's confirmed reservation gets the generic answer, without its product name». Mutación Q5 (un dato de respaldo para la reserva inexistente más `RS008` como nombrable, en `src/lib/data/reservations.ts` y `src/lib/domain/decision-refusal.ts`) → `× another shop's confirmed reservation gets the generic answer, without its product name` y `× another shop's pending reservation…`: `Tests  2 failed | 2 passed (4)`. Restaurado desde el árbol principal. |
| m2 · `console.error` en `readReservationName` | Sin cambios (observación) | Sigue igual; registra solo el código. No bloquea. |

## Medición HTTP (mía; `scratchpad/t10-testing-r2/medicion-r2.txt`)
- Las 24 comprobaciones de la ronda 1 (S0 a S5), con el mismo guion, sobre `next start -p 3300 -H 127.0.0.1`: `TOTAL 24 comprobaciones, 0 fallos`. Incluye el aviso con nombre y cantidad (nativo y JS), «Cerrar» ausente en el HTML sin JS (0 apariciones), campos fabricados sin efecto, aislamiento entre tiendas y clave conservada en error de campo.
- Encabezado en el HTML que sirve el servidor: `<h2 id="pendientes" tabindex="-1" class="text-lg font-semibold focus-visible:outline-2 …">`. Confirmado con `scratchpad/t10-testing-r2/ssr-h2.mjs`.
- Lo que la ronda no cambia (acciones, capa de datos) no se ha vuelto a medir más allá de esa tanda.

## Intentos de rotura que no encontraron nada
- Q1 y Q2 (foco mal dirigido o ausente): detectadas por la prueba del criterio 7 (ver H1).
- Q5 (reserva ajena confirmada con nombre filtrado): detectada por la prueba m1.
- Medición HTTP sin cambios de respuesta frente a la ronda 1: 24 de 24.

## No probado
- **Foco visible tras «Cerrar» con el teclado** (contorno `:focus-visible` del encabezado): requiere un navegador. No probado. Es el contorno visible que el criterio 7 pide conservar; se ve solo en Chrome.
- **Que el foco llegue al encabezado en el navegador real** tras «Cerrar»: no probado en navegador; el criterio se queda sin prueba fiable hasta cerrar H1.
- **Recorrido sin JavaScript en un navegador**: no probado (se mide por HTTP).
- **Recorrido del orquestador en Chrome** (19:18–19:22 de la ronda 1): no repetido aquí.
- Limpieza: servidor parado por PID (`pid-3300.txt`); el puerto 3300 queda libre. Worktree temporal eliminado tras retirar la unión de `node_modules` (el de `Z:\speed-paradigm-prueba` conserva sus 345 entradas y `next/package.json`). `git status` del árbol principal: sin cambios de esta ronda salvo este informe nuevo.
