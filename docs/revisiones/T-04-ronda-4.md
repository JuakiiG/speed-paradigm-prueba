# Revisión T-04 · ronda 4 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (ejecución cronometrada: 10 ficheros, 97 pruebas, `Duration 124.67s`; dos ejecuciones completas tras `npx supabase db reset`: `LIMPIO`, 97 pruebas cada una) · Supabase local: en marcha

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H5 (parte 1, persiste) | TST-01 (criterio 6b, aclaración O2) | M | Con la mutación de Testing (quitar `order by r.id` de la fase 1 de `release_expired_reservations`, `supabase/migrations/20261129110000_t04_ronda2.sql`) y `npx vitest run tests/db/ciclo-reserva.test.ts -t liberaciones`: falla en 2 de 20 ejecuciones (2 de 10 en la primera tanda, 0 de 10 en la segunda; `40P01` en las dos que fallan). Develop afirma 5 de 5; no lo he reproducido. Sin la mutación: 10 de 10 en verde (control, ver más abajo). El criterio de fiabilidad es el de la aclaración de H3 (falla en 3 de 3): no se cumple. | Que la prueba de liberaciones falle en 3 de 3 ejecuciones seguidas cuando se quita el orden de bloqueo de reservas, sin relajar ninguna aserción y sin mecanismos a mano. |
| H6 | TST-01 (la prueba debe fallar con la mutación; la intervención la ha debilitado) y espíritu de TST-02 | M | Mismo SQL y misma mutación en las dos rondas. Ronda 3 (una sola ronda: 20 llamadas sobre 80 vencidas, 4 productos, una tienda): 7 de 10 en rojo (medido). Ronda 4 (ocho rondas de 20 llamadas sobre 40 vencidas, cada una con su usuario y tienda): 2 de 20 en rojo (medido). El cambio ha reducido la contienda por ronda a la mitad y la sensibilidad ha bajado de 7/10 a 2/20. No se ha borrado ni relajado ninguna aserción; el debilitamiento está en la intensidad de la carrera. | Que la prueba recupere al menos la sensibilidad de la ronda 3 y que falle en 3 de 3 con la mutación. Lo que se mide es el resultado, no un mecanismo concreto. |

Nota: H5 y H6 comparten causa y prueba. Se separan porque H5 es la fiabilidad pedida en la ronda 3 y H6 es el efecto del cambio de la ronda 4 sobre esa fiabilidad.

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (criterio 4: varias vencidas del mismo producto) | Cerrado | SQL de `release_expired_reservations` idéntico al de la ronda 3 (`cmp` de la migración con la copia de la ronda 3: idéntica). La mutación `sum` → `max` de la ronda 3 dio `2 failed`; la prueba H1 no ha cambiado. |
| H2 (criterio 5: cancelar caducada → RS010) | Cerrado | `cancel_reservation` idéntica (migración `20261129100000` idéntica a la de la ronda 3, comprobado cuerpo a cuerpo). Mutación de la ronda 2 (`1 failed`) vigente. |
| H3 (criterio 6: bloqueo de confirmación) | Cerrado | `confirm_reservation` idéntica; prueba de 10 reservas sin cambios; mutación de la ronda 2 (3 de 3) vigente. Concurrencia medida hoy: 3 de 3 en verde (`4 passed | 15 skipped`). |
| H4 (DAT-06: migración aplicada editada) | Cerrado | `20261129100000_t04_ciclo_reserva.sql` idéntica a la de la ronda 3 (texto de la ronda 1). `20261129110000_t04_ronda2.sql` idéntica a la copia de la ronda 3 (`cmp`). `git status` las muestra como nuevas en el árbol; no hay cambios en la migración respecto a la ronda 3. |
| H5 parte 2 (orden de productos) | Cerrado | La fase de productos sigue quitada (SQL idéntico a la ronda 3). El razonamiento verificado en la ronda 3 se mantiene. |
| H5 parte 1 (fiabilidad) | Abierto | Ver H5 arriba. |

## Cambios en la prueba de liberaciones respecto a la ronda 3
- **Estructura**: la ronda 3 era una prueba con una sola ronda (20 llamadas simultáneas sobre 80 vencidas en 4 productos, en una tienda, reservas creadas en secuencia). La ronda 4 es una función auxiliar `raceConcurrentReleases(round)` llamada ocho veces: cada ronda tiene su propio usuario, su tienda, 4 productos, 40 vencidas (10 por producto, creadas en paralelo), una reserva vigente de control en A, 20 llamadas simultáneas, atrasar el tiempo solo de sus reservas y las mismas comprobaciones.
- **Datos**: total de 320 vencidas y 160 llamadas (antes 80 y 20). Por ronda, la mitad de vencidas y la misma cantidad de llamadas.
- **Aserciones**: las mismas siete. Comparado con el bloque de la ronda 3: ausencia de error en las llamadas, suma de lo devuelto igual al número de vencidas, stock de A (100/3), B, C y D (100/0), y estado de la vigente (`pending`). No se ha quitado ninguna.
- **Título**: cambia a «20 llamadas sobre 40 vencidas en 4 productos, repetidas en 8 rondas».
- **Tiempo**: límite de la prueba de 60 s (antes el valor por defecto). Sin `sleep`, `pg_sleep` ni `setTimeout`.
- **Determinismo (TST-04)**: cada ronda tiene sus datos (no hay datos compartidos). La prueba es probabilística por naturaleza al ser una carrera; eso no cambia con respecto a la ronda 3.

## Medición de H5 y H6 (con mutación, sobre la versión actual)
- Primera tanda: 2 de 10 en rojo (`r4-mut-1..10`). Segunda tanda: 0 de 10 (`r4b-mut-1..10`). Total: 2 de 20.
- Control sin mutación: 10 de 10 en verde (`r4-ctl-1..10`).
- Concurrencia sin mutación: 3 de 3 en verde.
- Referencia de la ronda 3, misma mutación, sobre una prueba de una sola ronda: 7 de 10 en rojo.

## Directrices recorridas (ronda 4: todas las que aplicaban)
- **SEG-01**: sin `sb_secret_`, `service_role`, contraseñas ni JWT en las migraciones, las pruebas ni los tipos (conteos a cero).
- **SEG-02**: sin cambios en el servidor; las pruebas de otra tienda y de sin sesión siguen en verde en el fichero completo.
- **SEG-05**: sin errores nuevos que lleguen al usuario.
- **SEG-06**: `release_expired_reservations` sigue `security definer`, `set search_path = ''`, con comprobación de tienda.
- **DAT-01**: sin cambios de tablas ni políticas (no re-medido en `pg_policies`).
- **DAT-02**: fichero completo en verde (aislamiento y control positivo).
- **DAT-03**: concurrencia 3 de 3 en verde.
- **DAT-05**: no aplica.
- **DAT-06**: cumplida. Migraciones idénticas a la ronda 3; `db reset` sin errores; `npx supabase migration list` no se ha vuelto a ejecutar en esta ronda.
- **TST-01**: H1, H2, H3 y H5 parte 2 cerrados; H5 parte 1 y H6 abiertos.
- **TST-02**: sin `.skip`, `.only` ni `.todo`; sin `as any`, `@ts-ignore` ni `eslint-disable`; sin aserciones quitadas (ver «Cambios»). La intensidad de la carrera sí se ha reducido: se trata en H6.
- **TST-03**: pruebas de H1 y H2 con control de «sí lo propio».
- **TST-04**: `npm run verify` completo tres veces (una cronometrada y dos tras el reset), las tres `LIMPIO` con 97 pruebas. La prueba de liberaciones es probabilística por ser una carrera; ver «Cambios».
- **TST-05**: sin `service_role` en `tests/`.
- **COD-01**: `LIMPIO` (tres veces).
- **COD-02**: sin `any`, `@ts-ignore` ni desactivación de lint en los ficheros nuevos.
- **COD-05, COD-06**: sin `console.log`; sin `catch` nuevos.
- **REP-01**: cambios de Develop en `tests/db/ciclo-reserva.test.ts`; sin migraciones ni tipos nuevos. `CLAUDE.md` y `docs/tareas.md` son del orquestador.
- **REP-02**: `package.json` sin cambios.
- **Tipos**: `database.types.ts` regenerado tras el reset: idéntico (`cmp`).

## No probado
- Que el resultado de Develop (5 de 5 con la mutación) se reproduzca en otra máquina: no lo he conseguido en esta. Puede haber una diferencia de entorno; la medición es la mía.
- Criterio 6b con exactamente 5 llamadas (la prueba usa 20 por ronda).
- Interbloqueos con más de 20 llamadas por ronda, o mezclando liberaciones con confirmaciones sobre los mismos productos.
- Duración en otras máquinas (medida aquí: 124.67 s de la suite de vitest).
- `pg_policies` (DAT-01) y el bundle (SEG-04): no re-medidos.
