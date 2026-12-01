# Revisión T-04 · ronda 2 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (tras `npx supabase db reset`: 10 ficheros, 97 pruebas; antes del reset, en la entrega: `LIMPIO`, 97 pruebas) · Supabase local: en marcha

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H4 | DAT-06 | M | `supabase/migrations/20261129100000_t04_ciclo_reserva.sql` ya estaba aplicada en local desde la ronda 1 (`npx supabase migration list` la muestra aplicada) y la ronda 2 la ha editado (cambia `release_expired_reservations`). Precedente del propio repositorio: las rondas de T-02 y T-03 añaden migraciones nuevas (`20261128130000_t02_ronda2.sql`, `20261128150000_t03_ronda2.sql`, `..._t03_ronda3.sql`, `..._t03_ronda4.sql`). | Que el cambio de `release_expired_reservations` vaya en una migración nueva, con fecha posterior, como en T-02 y T-03 (`create or replace function`), y que `20261129100000_t04_ciclo_reserva.sql` quede con el texto de la ronda 1. Después, `npx supabase db reset` sin errores y `npm run verify` en `LIMPIO`. |
| H5 | TST-01 (criterio 6b, aclaración O2) | M | Versión de `release_expired_reservations` sin el arreglo (la de la ronda 1), ejecutando `-t liberaciones` en tandas: 5 de 5 en verde, y después 8 de 10 en verde (2 de 10 en rojo, con 12 y 4 menciones de `40P01` en la salida). En total, 2 de 15 en rojo: la prueba no falla de forma fiable cuando el interbloqueo existe. Además, la mutación de la fase de productos (quitar `order by p.id`, `migración` copia en el scratchpad) pasa 5 de 5: el orden de bloqueo de productos no queda guardado por ninguna prueba. La versión corregida pasa 15 de 15 (5 + 10), sin `40P01`. | Que la prueba de liberaciones simultáneas falle de forma fiable (en todas las ejecuciones) cuando se quita el arreglo del orden de bloqueo, y que el orden de bloqueo de productos quede cubierto por una prueba que falle al quitarlo. No se pide un mecanismo concreto: la prueba tiene que reproducir el interbloqueo. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (TST-01, criterio 4: varias vencidas del mismo producto) | Cerrado | Mutación `sum` → `max` (medida): `Tests 2 failed | 17 passed` (fallan la de H1 y la de 6b). Versión actual: `tests/db/ciclo-reserva.test.ts` completo `19 passed (19)`. |
| H2 (TST-01, criterio 5: cancelar caducada → RS010) | Cerrado | Mutación `cancel_reservation` acepta `expired` (medida): `Tests 1 failed | 18 passed`, la de H2 (`expected null to deeply equal { code: 'RS010'…}`). Versión actual: 19/19. |
| H3 (TST-01, criterio 6, R1: bloqueo de confirmación) | Cerrado | Sin `for update` (medido, tres ejecuciones con `-t confirmaciones`): la prueba nueva de 10 reservas falla en 3 de 3 (`1 failed | 1 passed`, `2 failed`, `2 failed`). Versión actual: `-t concurrencia` tres veces, `4 passed | 15 skipped (19)` en las tres. |

## Criterio 6b (O2), medido por mí
- Versión sin arreglo: 2 interbloqueos `40P01` en 15 ejecuciones (ver H5). El criterio no se puede dar por verificado con esa prueba.
- Versión corregida: 15 de 15 ejecuciones sin error, sin `40P01` (`scratchpad/testing-T-04/6b-cur-*.txt`, `6bcur-*.txt`). Suma de lo devuelto y stock liberado una vez: comprobados por la propia prueba, que pasa.
- Criterio 6b con exactamente 5 llamadas: no medido por separado (la prueba usa 10 llamadas y 24 reservas).

## Intentos de rotura que no encontraron nada
- Concurrencia (criterio 6): `-t concurrencia` tres veces seguidas en la versión actual: verde en las tres.
- Fichero completo de T-04: `19 passed (19)` en la versión actual.
- Orden de bloqueo entre `reserve_stock` (un `update` condicional sobre el producto, sin bloquear reservas), `confirm_reservation` y `cancel_reservation` (reserva y después producto) y `release_expired_reservations` (reservas y después productos, ambas por id): leído, no hay ciclo de esperas posible. No medido bajo carga.
- Sin sesión: 42501 en confirmar y liberar (medido en la ronda 1; sin cambio en la ronda 2).
- Pruebas nuevas con control: H1 (la reserva vigente se queda `pending` y el stock reservado es 1), H2 (la reserva vigente de 3 se mantiene).

## Directrices recorridas (ronda 2: todas las que aplicaban)
- **SEG-01**: sin `sb_secret_`, `service_role`, contraseñas ni URLs con credenciales en la migración, las pruebas nuevas y `src/lib/supabase/database.types.ts` (conteos a cero).
- **SEG-02**: sin cambios en el servidor; las pruebas de otra tienda y sin sesión siguen en verde.
- **SEG-05**: sin errores nuevos de la base que lleguen al usuario.
- **SEG-06**: `release_expired_reservations` sigue `security definer`, `set search_path = ''` y comprueba la tienda con `current_shop_id()`.
- **DAT-01**: sin cambios de tablas ni políticas (no re-medido en `pg_policies`).
- **DAT-02**: aislamiento y control positivo en pruebas (19/19).
- **DAT-03**: concurrencia tres veces en verde.
- **DAT-05**: no aplica (sin restricciones nuevas).
- **DAT-06**: incumplida, ver H4.
- **TST-01**: H1, H2 y H3 cerrados; H5 abierto.
- **TST-02**: sin `.skip`, `.only` ni `.todo` nuevos; sin `as any`, `@ts-ignore` ni `eslint-disable`. Las pruebas de la ronda 1 siguen en sus líneas (describe en 38, 88, 145, 202, 241): solo se han añadido pruebas, no se han borrado ni debilitado. Comprobado por anclas y lectura, no por diff (el fichero es nuevo y no tengo copia de la ronda 1 en disco).
- **TST-03**: las pruebas nuevas de H1 y H2 tienen control de «sí lo propio».
- **TST-04**: `npm run verify` completo dos veces (antes y después del `db reset`), ambas `LIMPIO` con 97 pruebas.
- **TST-05**: sin `service_role` en `tests/`.
- **COD-01**: `LIMPIO`.
- **COD-02**: sin `any`, `@ts-ignore` ni desactivación de lint; los `as` que aparecen son cadenas SQL, no casts.
- **COD-04**: sin cambios fuera de la capa de pruebas y la migración.
- **COD-05, COD-06**: sin `console.log`; sin `catch` nuevos.
- **REP-01**: cambios de Develop en la migración, las pruebas nuevas y los ayudantes; `CLAUDE.md` y `docs/tareas.md` son del orquestador.
- **REP-02**: `package.json` sin cambios.

## No probado
- Interbloqueos con más de 10 llamadas o con caducidades y confirmaciones mezcladas sobre los mismos productos (no medido bajo carga).
- Criterio 6b con exactamente 5 llamadas (la prueba usa 10).
- La salida roja de las pruebas nuevas antes del cambio (las mutaciones sí se han medido; la salida roja inicial es la de la entrega).
- `pg_policies` (DAT-01) y el bundle (SEG-04): no re-medidos en esta ronda.
