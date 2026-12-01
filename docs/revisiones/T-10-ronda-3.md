# Revisión T-10 · ronda 3 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas · Supabase local: en marcha · HTTP: `next build` + `next start -p 3300 -H 127.0.0.1` del árbol entregado

Tandas de `npm run verify` (hora al inicio y al final; últimas líneas no vacías):
- Tanda 1: 19:56:42 → 19:58:21. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  440 passed (440)`.
- Tanda 2: 19:58:21 → 19:59:55. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  440 passed (440)`.
- Tanda 3: 19:59:59 → 20:01:35. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  440 passed (440)`.

Alcance de la entrega: el encabezado «Pendientes» pasa a `src/app/(panel)/reservas/pendientes-titulo.tsx` (`TituloPendientes`, `ID_TITULO_PENDIENTES`); `page.tsx` lo renderiza; `pending-reservations.tsx` enfoca por la constante; `tests/unit/avisos-reservas.test.tsx` usa el componente real. Sin cambios en migraciones ni en `package.json`. `git status` del árbol principal: los mismos ficheros de las rondas 1 y 2 más el nuevo `pendientes-titulo.tsx`.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H2 | TST-01 (criterio 7 de T-10; residuo de H1 de la ronda 2) | M | Mutaciones en un worktree temporal (HEAD + entrega; `node_modules` por unión, retirada antes de borrar el worktree), con `vitest run --project unit tests/unit/avisos-reservas.test.tsx tests/unit/aviso-cerrable.test.tsx`: **Q6** (`page.tsx` sustituye `<TituloPendientes />` por un `<h2>` escrito a mano, con `tabIndex={-1}`) → `Tests  8 passed (8)`; **Q7** (`page.tsx` deja de renderizar el encabezado) → `Tests  8 passed (8)`. Con Q7 la página no tiene destino del foco: tras «Cerrar» el foco cae en `<body>`, lo que el criterio 7 prohíbe, y todas las pruebas siguen en verde. Q3 (sin `tabIndex` en el componente) y Q8 (la lista enfoca un botón) sí se detectan: `Tests  2 failed | 6 passed (8)` en ambas. | Que la prueba del criterio 7 falle si `page.tsx` no renderiza `TituloPendientes` o si lo sustituye por otro marcado. Por ejemplo, una prueba que lea `page.tsx` y compruebe que contiene `<TituloPendientes />`, o que la página se renderice de forma que el encabezado aparezca en el DOM. Roja obligatoria contra Q6 y Q7. |
| m1 | UX-01 (observación) | m | Con Q4 (`ID_TITULO_PENDIENTES = "pendientes-x"`, el id del componente y el destino del foco cambian juntos) → `Tests  8 passed (8)`: el foco sigue bien. Pero `page.tsx` sigue con `<section aria-labelledby="pendientes">`: esa sección queda sin nombre accesible. Ninguna prueba lo mira. | Que la sección y el encabezado compartan el id desde la constante (o que la prueba compruebe `aria-labelledby`). No bloquea por sí solo. |

Nota sobre la mutación Q4 de la entrega: Develop reporta que Q4 hace fallar las dos pruebas. Con el cambio que yo hice (la constante, que alimenta a la vez el `id` y el foco), las pruebas pasan. Lo que sí las hace fallar es cambiar solo el `id` literal del componente sin tocar la constante del foco; esa variante no la he ejecutado, la deduzco del código (`getElementById` no encontraría el destino). Lo dejo como deducido, no medido.

## Ronda anterior (`docs/revisiones/T-10-ronda-2.md`)
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 · TST-01 · M (la prueba del foco reproducía el encabezado) | **Parcialmente cerrado**. La prueba usa ya el componente real, y las mutaciones del componente se detectan (Q3, Q8). Quedan sin detectar las del uso en `page.tsx` (Q6, Q7): ver H2. | Q3 y Q8: `Tests  2 failed | 6 passed (8)`. Q6 y Q7: `Tests  8 passed (8)`. |
| m1 · reserva confirmada de la otra tienda | Cerrado (sigue) | Prueba en `tests/db/avisos-reservas.test.ts` (ronda 2). |
| m2 · `console.error` en `readReservationName` | Sin cambios (observación) | Solo registra el código. |

## Regresión de las rondas 1 y 2
- `npm run verify` en `LIMPIO` tres veces, con las 440 pruebas de las tres tandas.
- HTTP (`scratchpad/t10-testing-r3/medicion.mjs`, con `next start -p 3300 -H 127.0.0.1`): las 24 comprobaciones de las rondas 1 y 2 dan `TOTAL 24 comprobaciones, 0 fallos`. Incluye aviso con nombre y cantidad en nativo y JS, «Cerrar» ausente en el HTML sin JS, campos fabricados sin efecto, aislamiento entre tiendas, clave conservada en error de campo y dos envíos con la misma clave que suman +2.
- El encabezado servido por el servidor: `<h2 id="pendientes" tabindex="-1" class="text-lg font-semibold focus-visible:outline-2 …">` (`ssr-h2.mjs`). Coincide con la ronda 2.

## Intentos de rotura que no encontraron nada
- Q3 y Q8 (sin `tabIndex` en el componente; foco a un botón): detectadas.
- Q4 (renombrar el id del componente y el destino del foco juntos): no detectada, pero el foco sigue bien; se anota como m1.

## No probado
- **Foco visible tras «Cerrar» con el teclado** (contorno `:focus-visible`): requiere un navegador. No probado.
- **Que el foco llegue al encabezado en un navegador real**: no probado en navegador. Por código y por la prueba unitaria, sí; en navegador, no.
- **Recorrido sin JavaScript en navegador**: no probado (medido solo por HTTP).
- **Variante de Q4 que cambia solo el `id` literal del componente**: no ejecutada; deducida (ver nota).
- Limpieza: servidor parado por PID (7328); el puerto 3300 queda libre. Junction de `node_modules` retirada con `Delete()` (no recursivo); el `node_modules` del árbol principal conserva 345 entradas. Worktree temporal eliminado. `git status` del árbol principal: sin cambios de código de esta ronda aparte de la entrega.
