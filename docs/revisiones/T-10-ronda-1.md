# Revisión T-10 · ronda 1 · 2026-11-30
**Veredicto**: APROBADO (sin hallazgos B ni M; dos menores)
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas · Supabase local: en marcha · HTTP: `next build` + `next start -p 3300` del árbol entregado (HEAD `02b7639` + entrega sin confirmar)

Tandas de `npm run verify` (hora al inicio y al final; últimas líneas no vacías):
- Tanda 1: 18:55:10 → 18:56:47. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  437 passed (437)`.
- Tanda 2: 18:56:53 → 18:58:45. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  437 passed (437)`.
- Tanda 3: 18:58:51 → 19:00:29. `LIMPIO`. `Test Files  48 passed (48)`, `Tests  437 passed (437)`.

Línea base de la entrega: `git status` y `git diff --stat` coinciden con lo entregado (5 ficheros modificados en `src/` y `tests/`, 83 inserciones y 26 borrados; 7 ficheros nuevos; `docs/tareas.md` lo modifica el orquestador, 61 inserciones). Sin cambios en `package.json`, `package-lock.json`, `supabase/migrations/` ni `.env`.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| m1 | TST-03 / criterio 5 de T-10 | m | `tests/db/avisos-reservas.test.ts` prueba el caso «reserva pendiente de la otra tienda» (respuesta `Reserva no encontrada`). El caso «reserva confirmada de la otra tienda» no tiene prueba propia. Sondeo propio (no committeado, en worktree temporal): alice cancela o confirma la reserva confirmada de bob → `{"missing":{"message":"Reserva no encontrada"},"otherConfirmed":{"message":"Reserva no encontrada"},"otherExpired":{"message":"Reserva no encontrada"}}`, mismo texto que una reserva inexistente. El comportamiento es correcto (R3 y criterio 1). | Añadir la prueba de «confirmada de la otra tienda» para fijar que no se distingue de la inexistente. No bloquea. |
| m2 | COD-06 (observación) | m | `src/lib/data/reservations.ts`, `readReservationName`: `console.error("[datos] no se pudo leer la reserva para el aviso, código:", error.code ?? "sin código")`. Solo registra el código, no el valor; el resultado sigue siendo el aviso genérico. No es `console.log` de depuración. | Ninguna acción obligatoria; anotar si el proyecto fija una política de logs del servidor. |

## Ronda anterior
Primera ronda: no hay informe previo.

## Mutaciones (TST-01 y TST-02)
Worktree temporal sobre HEAD con la entrega aplicada (`node_modules` enlazado por unión, retirado antes de borrar el worktree; `node_modules` del árbol principal comprobado: 345 entradas, `next` y `vitest` presentes). Cada mutación se revirtió copiando desde el árbol principal.

| Id | Mutación | Pruebas que la detectan | Resultado |
|---|---|---|---|
| A | El rechazo de confirmar/cancelar no nombra la reserva (vuelve a `failure` genérico) | `tests/db/avisos-reservas.test.ts` | detectada: `Tests  3 failed (3)` |
| B | El aviso pone «(1 uds)» en vez de la cantidad real | `tests/unit/decision-refusal.test.ts` | detectada: `Tests  2 failed | 10 passed (12)` |
| D | La lista muestra su aviso aunque la última acción fuera la del formulario de reservar | `tests/unit/avisos-reservas.test.tsx` | detectada: «the refusal of a decision disappears when the user reserves» |
| E | El formulario de reservar no marca su origen al enviar | `tests/unit/avisos-reservas.test.tsx` | detectada: misma prueba |
| F | El campo oculto de la clave ignora la clave conservada mientras el aviso está oculto | `tests/unit/avisos-reservas.test.tsx` | detectada: «the key kept after an unknown result survives a decision and the closing of the notice» |
| G | «Cerrar» no quita el aviso | `tests/unit/avisos-reservas.test.tsx` | detectada: «Cerrar removes the notice of the list without calling the server» |
| H | El HTML del servidor muestra «Cerrar» (snapshot de servidor a `true`) | `tests/unit/aviso-cerrable.test.tsx` | detectada: «the server HTML has the notice and no inert Cerrar button» |
| I | La acción no conserva la clave tras un resultado desconocido | `tests/unit/envoltorios-reservas.test.ts` | detectada: «keeps the key of a call whose result is unknown, and still refreshes the stock views» |

Pruebas de regresión de la mutación fallida: `tests/db/reservas-datos.test.ts` pasa en el árbol restaurado (rc 0).

## Comprobaciones de la entrega (lo que cambia de lo aprobado)
- **Expectativa cambiada en `tests/db/reservas-datos.test.ts`**: se mantiene la fuerza. El `toEqual` sigue siendo exacto y el stock sigue comprobándose después (`stock_on_hand: 10, stock_reserved: 4`). Solo cambia el texto esperado a «No se pudo confirmar la reserva de Producto LAT-1 (4 uds): ha caducado.», que es lo que pide el criterio 1. No hay `skip`, `only` ni `todo`.
- **Criterio 4 (clave de T-09)**: medido por HTTP en los dos caminos. Error de campo: la clave vuelve en el campo oculto (nativo) y en la respuesta (JS). Rechazo de la base por stock: la clave del campo oculto es distinta de la enviada (nativo). Dos envíos con la misma clave: el stock reservado sube exactamente +2 (nativo y JS). La parte «tras Cerrar» y «resultado desconocido» se cubre con las pruebas unitarias (mutación F detectada) y no se puede provocar por HTTP.
- Pruebas `tests/db/`: ningún `service_role` en las pruebas nuevas ni en las tocadas (las menciones son comentarios). Sin `any`, `as`, `@ts-ignore`, `eslint-disable` ni `console.` nuevos en el diff salvo el `console.error` de m2.

## Medición HTTP (mía; `next start -p 3300`; `scratchpad/t10-testing-r1/medicion-run6.txt`)
Dos tiendas (alice, bob). Alice con dos sesiones de verdad (A1 y A2), cada una con sus propias peticiones. Vista de pantalla vieja (A1) y de pantalla de otra tienda (bob con el formulario de alice). 24 comprobaciones, 0 fallos:

| Id | Camino | Resultado medido |
|---|---|---|
| S0 | sin sesión | `GET /reservas` → 307 |
| S1.0 | nativo | reservar 2 → 303, reserva creada |
| S1.1 | nativo, A2 | A2 confirma → 200, ya no pendiente |
| S1.2 | nativo, A1 con pantalla vieja | 200; aviso `No se pudo cancelar la reserva de Producto T10-A (2 uds): ya no está pendiente.` |
| S1.3 | nativo | la fila rechazada sale de la lista |
| S1.4 | nativo (criterio 3) | apariciones de «Cerrar» en el HTML sin JS: 0 |
| S1.5 | nativo (SEG-05) | sin texto de Postgres ni códigos RS en la página |
| S1.6 | nativo (criterio 2) | tras reservar 1 (303) el aviso de la decisión desaparece |
| S1.7 | nativo | reservar 50 → 200; aviso `No hay stock suficiente. Disponibles ahora: 7` |
| S1.8 | nativo (criterio 2) | cancelar otra reserva acepta (200); el aviso de stock desaparece |
| S2.1 | JS, A1 con pantalla vieja | 200; aviso con nombre y cantidad del servidor |
| S2.2 | JS, campos fabricados | `productName`, `quantity` y `message` enviados a mano no aparecen en la respuesta |
| S2.3 | JS, id no válido | 200; sin texto interno |
| S3.1 | nativo, bob | la lista de bob no muestra la reserva ni el producto de alice |
| S3.2 | JS, bob sobre la reserva confirmada de alice | `Reserva no encontrada`; sin «Producto T10-A» (criterio 5) |
| S3.3 | nativo, bob sobre la reserva de alice | igual que S3.2 |
| S3.4 | nativo, control positivo | bob ve su aviso con su producto `No se pudo cancelar la reserva de Producto T10-B (2 uds): ...` |
| S3.5 | nativo, alice | la lista de alice no muestra productos de bob |
| S4.1 | nativo, error de campo | la clave enviada vuelve en el campo oculto |
| S4.2 | nativo, dos envíos con la misma clave | stock reservado 0 → 2 (+2) |
| S4.3 | nativo, rechazo de la base | la clave del campo oculto cambia |
| S4.4 | JS, error de campo | la clave enviada aparece en la respuesta |
| S4.5 | JS, dos envíos con la misma clave | stock reservado 2 → 4 (+2) |
| S5.1 | nativo, GET limpio | una página nueva no trae avisos anteriores |

Ruta JS: la petición se hace con la cabecera `Next-Action` y el cuerpo que genera `encodeReply` de `next/dist/compiled/react-server-dom-webpack/client.node.js` con `[estado, FormData]`. La ronda de Develop no la reprodujo; esta sí.

## Intentos de rotura que no encontraron nada
- Campos fabricados en el formulario JS (`productName`, `quantity`, `message`): no llegan al aviso.
- Id de reserva no válido: respuesta sin texto interno.
- Reserva de la otra tienda, confirmada o pendiente: mismo aviso genérico que una reserva inexistente (sondeo con el worktree; ver m1).
- Acción sin sesión (POST a `/reservas` con el id de la acción y sin cookie): respuesta 200 con cuerpo `{}` y la reserva sigue pendiente con la sesión de alice. No he podido confirmar si lo frenó el proxy o la acción; el servidor ya estaba parado cuando lo intenté de nuevo para comprobar la redirección. Sin cambios en esa ruta en el diff.
- Texto de Postgres o códigos RS en las respuestas medidas: ninguno.
- Mutaciones A, B, D, E, F, G, H, I: todas detectadas (tabla arriba).

## No probado
- **«Cerrar» con JavaScript en navegador** (criterio 3): que aparece tras hidratar y que quita el aviso. Las pruebas unitarias lo cubren con jsdom, no con un navegador. No probado.
- **Teclado y foco visible** de «Cerrar» (criterio 3, UX-01): no hay navegador. No probado.
- **Criterio 2 por JS**: el estado vive en el cliente; por HTTP no es medible. Cubierto por `tests/unit/avisos-reservas.test.tsx` (con mutaciones D y E detectadas).
- **Criterio 4 «tras Cerrar» y «resultado desconocido»**: no provocable por HTTP sin tocar la base (regla). Cubierto por pruebas unitarias (mutaciones F e I) y por la prueba de `tests/db/`.
- **Caducada por HTTP** (RS009): no medido; cubierto por `tests/db/avisos-reservas.test.ts`.
- **Dos sesiones**: alice usa A1 para peticiones JS y nativas, y A2 para peticiones nativas. Las dos sesiones hacen peticiones, pero no todas las combinaciones de camino.
- **Acción sin sesión**: no determinado si la frena el proxy o la propia acción; ver intentos de rotura.
- **Línea base HTTP antes de la entrega**: no medida (no es necesaria para esta tarea).
- Limpieza: servidor de 3300 parado por PID (`pid-3300.txt`); el puerto 3300 queda libre. Worktree temporal eliminado (la unión retirada antes de borrar). Las pruebas `tests/db/` no corrieron a la vez que las de otro worktree.
