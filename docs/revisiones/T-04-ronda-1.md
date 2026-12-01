# Revisión T-04 · ronda 1 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (antes del `db reset`: 10 ficheros, 93 pruebas; después del `db reset`: `LIMPIO`, 10 ficheros, 93 pruebas) · Supabase local: en marcha

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | TST-01 (criterio 4 de T-04) | M | Mutación en Supabase local: en `release_expired_reservations` se cambia `sum(e.quantity)` por `max(e.quantity)` (`supabase/migrations/20261129100000_t04_ciclo_reserva.sql:146`). `npx vitest run tests/db/ciclo-reserva.test.ts` → `Tests 15 passed (15)`: la mutación sobrevive. Causa: las pruebas de caducidad solo tienen una reserva vencida por producto (`tests/db/ciclo-reserva.test.ts:136-139` y `:159-163`). | Que exista una prueba con dos reservas vencidas del mismo producto de la misma tienda que compruebe el número devuelto y el stock reservado liberado (la suma de las dos), y que falle si solo se libera una. |
| H2 | TST-01 (criterio 5 de T-04: «cancelar una caducada → error de dominio») | M | Mutación en Supabase local: `cancel_reservation` acepta también `expired` (migración `:101`). `Tests 15 passed (15)`: sobrevive. Ninguna prueba de cancelación (`tests/db/ciclo-reserva.test.ts:88-128`) cancela una reserva con estado `expired`. Lectura (no medida en números): el efecto sería devolver otra vez el stock que la caducidad ya devolvió (migración `:110-113`). | Que cancelar una reserva caducada dé «La reserva ya no está pendiente» (RS010) sin tocar el stock, con una prueba que falle si la función acepta esa cancelación. |
| H3 | TST-01 (criterio 6 de T-04, R1) | M | Mutación en Supabase local: se quita el `for update` de `confirm_reservation` (migración `:37`). Con la mutación, `npx vitest run tests/db/ciclo-reserva.test.ts -t "5 confirmaciones"` falla en 2 de 3 ejecuciones (`1 failed | 14 skipped`, `1 failed`, y una ejecución en verde `1 passed`). La prueba «confirmar y cancelar a la vez» sí falló con la mutación. Sin la mutación, la de 5 confirmaciones pasa en las 3 ejecuciones. | Que la prueba de 5 confirmaciones simultáneas falle de forma fiable (en todas las ejecuciones) cuando se quita el bloqueo de la confirmación. No se debe relajar ni borrar la prueba existente: si hace falta, se añade una que fuerce el solapamiento. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| — | Primera ronda de T-04 | — |

## Criterios de T-04 y directrices comprobadas
- **Criterio 1** (firma, `security definer`, `search_path = ''`, solo `authenticated`): medido con la prueba de catálogo (`tests/db/ciclo-reserva-esquema.test.ts`), que pasa; anon no puede ejecutar (medido con cliente anónimo, ver abajo).
- **Criterios 2 y 3** (confirmar y cancelar, incluida la cancelación de una pendiente vencida): pruebas `ciclo-reserva.test.ts:39`, `:98`; pasan.
- **Criterio 4**: la caducidad con dos tiendas y control positivo y negativo pasa; la cobertura de varias reservas vencidas no existe (H1).
- **Criterio 5**: confirmar repetida, confirmar cancelada o caducada (RS010), cancelar confirmada (RS010) pasan; cancelar caducada no está cubierta (H2).
- **Criterio 6**: la de confirmar y cancelar a la vez pasa; la de 5 confirmaciones pasa tres veces seguidas, pero no detecta de forma fiable la ausencia de bloqueo (H3).
- **Criterio 7**: otra tienda e inexistente dan RS008 (`:170-184`); sin sesión 42501 (`:186-195`); sin tienda 42501 (`:197-204`). Pasan.
- **Criterio 8**: `stock_reserved` y `reservations` siguen sin escritura directa para `authenticated` (prueba de catálogo, pasa); no hay funciones auxiliares.
- **Criterio 9**: códigos RS008-RS010 y mensajes documentados en la cabecera de la migración (`:7-10`); los mensajes de dominio son los que llegan al cliente.
- **Criterio 10**: `database.types.ts` regenerado de nuevo con `npx supabase gen types typescript --local`: diff vacío (medido). `verify` → `LIMPIO`.
- **SEG-01**: sin secretos en el diff. En el historial, `sb_secret_` aparece solo en `.env.example` con valores vacíos y en informes de revisión; no hay JWT ni `sb_secret_` con valor (medido por conteo, sin imprimir valores).
- **SEG-02 y SEG-06**: las tres funciones resuelven la tienda con `current_shop_id()`, `search_path = ''` (migración `:23`, `:78`, `:125`); usuario de otra tienda y sin sesión, probados.
- **TST-02**: `git diff -- tests/` vacío; ningún `skip`, `only` ni `todo` nuevo; no hay `as any` ni `@ts-ignore` en los ficheros nuevos.
- **TST-04**: `verify` completo dos veces (antes y después del `db reset`), ambas `LIMPIO` con 93 pruebas; la concurrencia, tres veces seguidas.
- **TST-05**: ningún `service_role` en las pruebas nuevas ni en `tests/`.
- **DAT-06**: `supabase/migrations/` sin cambios en ficheros existentes; `db reset` aplica todo desde cero sin errores (medido).
- **COD-02, COD-06**: sin `console.log`; los `as` de `ciclo-reserva-esquema.test.ts` están dentro de cadenas SQL, no son casts de TypeScript.
- **REP-01, REP-02**: el diff de Develop son la migración, las pruebas nuevas, `tests/db/support/ciclo.ts`, `tests/db/support/tiempo.ts` y `database.types.ts`; `package.json` sin cambios. `CLAUDE.md` y `docs/tareas.md` aparecen modificados, pero son del orquestador y no de Develop.
- **SEG-04, DAT-01**: no medidos (no hay cambios en `src/` fuera de los tipos ni en tablas; el bundle no se ha revisado en esta ronda).

## Intentos de rotura que no encontraron nada
- Concurrencia: `-t "concurrencia del ciclo"` tres veces seguidas → `Tests 2 passed | 13 skipped (15)` en las tres (`scratchpad/testing-T-04/conc-1..3.txt`).
- Sin sesión (cliente anónimo, script en el scratchpad que solo muestra código y mensaje): `confirm_reservation` → `code=42501`, `message="permission denied for function confirm_reservation"`; `release_expired_reservations` → `code=42501`, `message="permission denied for function release_expired_reservations"`. El mensaje lo escribe PostgREST, no el código de la app (ver observaciones).
- Pruebas de catálogo (firma, `search_path`, privilegios): pasan sin cambios.
- Mutación de `confirm_reservation` sin el chequeo de caducidad: no aplicada (la prueba de caducidad al confirmar, `ciclo-reserva.test.ts:61`, la cubre; no medida con mutación).

## Observaciones (no son hallazgos; para tareas posteriores)
- **O1** (para T-05): sin sesión, PostgREST devuelve el texto de Postgres `permission denied for function …`. Es una respuesta de la plataforma, por eso no entra en SEG-05; la Server Action de T-05 debe verificar el usuario antes de llamar y no reenviar ese texto.
- **O2**: dos `release_expired_reservations` simultáneas en la misma tienda pueden bloquear filas en distinto orden (posible interbloqueo `40P01`). Develop lo declaró como no analizado; no lo he probado.

## No probado
- La salida roja de la prueba antes de la migración: no la he reproducido; es la que aporta Develop en su entrega.
- Recorrido de la mutación de `release_expired_reservations` con dos caducidades simultáneas (O2).
- Bundle (`.next/static`) y `pg_policies`: no son objeto de esta tarea y no se han medido.
- Las mutaciones se hicieron redefiniendo las funciones en Supabase local con copias del scratchpad; se restauraron después con `db reset`, y `verify` volvió a `LIMPIO`.
