# Revisión T-09 · ronda 1 · 2026-11-30
**Veredicto**: APROBADO
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas (árbol principal, HEAD `0d35c6a` + entrega sin confirmar) · Supabase local: en marcha

Tandas (`date` al inicio y al final):
- Tanda 1: 14:32:33 → 14:34:49. Últimas tres líneas: vacía, vacía, `LIMPIO`. `Test Files 44 passed (44)`, `Tests 412 passed (412)`.
- Tanda 2: 14:34:49 → 14:36:26. Últimas tres líneas: vacía, vacía, `LIMPIO`. `Test Files 44 passed (44)`, `Tests 412 passed (412)`.
- Tanda 3: 14:36:26 → 14:38:02. Últimas tres líneas: vacía, vacía, `LIMPIO`. `Test Files 44 passed (44)`, `Tests 412 passed (412)`.
- Ninguna tanda tuvo tiempo agotado en `tests/db` (H4 no apareció).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| m1 | TST-01 | m | `tests/unit/reserve-form.test.tsx:79-87`, «keeps the same key after a refused reservation»: solo comprueba que el formulario muestra la clave que recibe por prop. Pasaría igual si la página dejara de generar clave nueva tras un rechazo. | Que el nombre no afirme lo que no prueba, o una prueba que fije la política (la clave cambia tras un rechazo, la medimos por HTTP en esta ronda). No bloquea. |

No hay hallazgos B ni M.

## Ronda anterior
(Primera ronda: no aplica.)

## Mediciones por HTTP (mías; `next build` + `next start` en 3300; entrega aplicada en el árbol principal)
Dos sesiones del mismo usuario (A1 y A2, cookies separadas) en todos los escenarios de rechazo. Cifras copiadas de mis salidas (`medicion-testing-run1.txt`, `medicion-testing-2-run1.txt`, `medicion-testing-3-run2.txt`). «Antes» no lo he medido: no reconstruí HEAD, así que no contrasto las cifras de Develop.

| Camino | Paso | HTTP | Aviso (HTML visible / payload) | Id de la fila rechazada | Disponible del selector | Cifra del aviso |
|---|---|---|---|---|---|---|
| Nativo | 1. confirmar tras cancelar en otra sesión | 200 | 1 `role="alert"` | 0 | 10 | n/a |
| JS (`Next-Action`) | 1. confirmar tras cancelar en otra sesión | 200 | 1 en payload | 0 | 10 | n/a |
| Nativo | 2. reservar 4 con stock 2 (página vieja) | 200 | 1 `role="alert"` visible | n/a | 2 | 2 |
| JS (`Next-Action`) | 2. reservar 4 con stock 2 (página vieja) | 200 | 1 en payload | n/a | 2 | 2 (prueba E: 7 con selector 7) |

Decisión desconocida: nativo 200, texto genérico en `role="alert"`, pendientes 2 → 2. JS 200, texto genérico en payload 1 vez, pendientes 6 → 6. No toca nada.

Dos tiendas (usuarios A y B, cada uno con su tienda): la lista y el selector de B no muestran productos de A (0 apariciones) ni al revés (0). Reservar un producto de B desde A: 200, aviso «Producto no encontrado», stock de B sin cambios (7 → 7). Sin sesión, POST a `/reservas`: 307.

## Idempotencia de extremo a extremo (T-07 criterio 2) y tipos de error de la acción
| Caso | Resultado medido |
|---|---|
| Dos envíos nativos simultáneos con la misma clave | 303 y 303; 1 fila nueva (id único); disponible 10 → 7 |
| Dos envíos JS simultáneos con la misma clave | 200 y 200; disponible 10 → 7 (una sola reserva de 3) |
| Misma clave, otra cantidad (RS005) | aviso «Esa reserva ya se hizo con otros datos»; 0 filas nuevas; disponible 7 → 7 |
| RS003 y luego reintento con la misma clave | 1 fila nueva; disponible 10 → 7 |
| RS004 (producto ajeno) y luego reintento con la misma clave | aviso «Producto no encontrado»; 1 fila nueva tras el reintento; disponible 7 → 5 |
| RS002 (clave en blanco) y luego reintento con la misma clave | aviso «La clave de la reserva no es válida»; 1 fila nueva tras el reintento; disponible 5 → 3 |
| Errores de entrada (cantidad 0, -1, 2.5, producto vacío) | 200 cada uno, 1 aviso cada uno, sin filas nuevas |
| Clave de página: dos GET de `/reservas` | claves distintas |
| Clave tras un rechazo RS003 (nativo) | cambia (la página re-renderizada da una clave nueva) |

Lectura: el rechazo no guarda nada y el reintento con la misma clave crea una sola reserva. Es coherente con la lectura de la migración (`20261128140000_t03_reservas.sql`, líneas 148-194: la respuesta repetida sale antes del chequeo de stock; RS003 se lanza dentro de la transacción y la revierte).

Nota de medición: en mi primera pasada conté filas con `<li>` y el payload duplicaba la fila (salía 2 con una sola reserva); lo corregí contando ids únicos. Y mi regex del texto RS005 y de la cifra en payload estaban mal; corregidos en las pasadas 2 y 3. Las cifras de esta tabla son las corregidas.

## Mutaciones (worktree temporal con la entrega aplicada por `git apply`; cada una restaura el original)
| Prueba | Resultado |
|---|---|
| Roja original: `actions.ts` de HEAD + pruebas nuevas | 2 fallan (`shows the refusal of the data layer and revalidates the stock views`, `shows the stock message and revalidates the stock views when the stock is not enough`), 15 pasan. Como indica Develop. |
| Verde: entrega sin mutar | 17 de 17 |
| M1: `finishDecision` revalida solo en el éxito (orden de HEAD) | detectada: 1 fallo (`shows the refusal of the data layer…`) |
| M2: sin revalidar el rechazo por stock | detectada: 1 fallo (`shows the stock message…`) |
| M3: decisión desconocida revalida | detectada: 3 fallos (`answers … with the generic message and calls neither function`) |
| M4: revalida también los errores de campo | detectada: 1 fallo (`returns the field errors…`) |
| M5: la lista oculta el aviso cuando no quedan filas | detectada: 1 fallo (`keeps the refusal visible when the reservation leaves the list`) |

Tras las mutaciones: entrega restaurada, 17 de 17 verde. El worktree se eliminó.

## Intentos de rotura que no encontraron nada
- Idempotencia con dos envíos simultáneos (nativo y JS), con reintentos tras cada tipo de error de la acción, y con clave distinta en la misma página: sin duplicados.
- Aislamiento entre dos tiendas con dos usuarios: sin filtraciones en ambos sentidos.
- Sin sesión: 307.
- Diff: sin secretos (`sb_secret_`, `service_role`, `SUPABASE_SERVICE`, `password=`, `postgres://`), sin `.skip`/`.only`/`.todo`, sin `any`, `@ts-ignore` ni `eslint-disable`, sin `console.`; sin cambios en `package.json`, `package-lock.json`, `tests/db` ni `supabase/`.

## No probado
- Navegador real. El aviso en el DOM del cliente tras aplicar una respuesta RSC real no se ha visto: solo cubren la prueba de `rerender` en jsdom y la mutación M5 (que sí falla).
- Cifras «antes» de Develop: no las reconstruí.
- Rama «otro» de `failure(error, "other")` en `src/lib/data/reservations.ts`: no se puede provocar desde HTTP sin tocar la base. Por lectura: un error que llega a la página solo viene de una transacción revertida, así que la clave nueva no puede descontar dos veces. Riesgo menor, no comprobado.
- Criterio 10 de T-08 (el selector conserva el producto tras un error): no re-medido en esta ronda.
- Orden simultáneo de dos reservas de clientes distintos (criterio 2 de T-09 no lo exige; la concurrencia la cubre `tests/db`, sin cambios en esta entrega).
