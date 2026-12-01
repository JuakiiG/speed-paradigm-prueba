# Revisión T-04 · ronda 3 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (dos ejecuciones completas tras `npx supabase db reset`: 10 ficheros, 97 pruebas cada una) · Supabase local: en marcha

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H5 (parte 1, mantenido) | TST-01 (criterio 6b, aclaración O2) | M | Con el orden de bloqueo de reservas quitado de `release_expired_reservations` (fase 1, `order by r.id`), `npx vitest run tests/db/ciclo-reserva.test.ts -t liberaciones` falla en 7 de 10 ejecuciones (`1 failed | 18 skipped`, con `40P01` en la salida). Develop midió 3 de 5. La versión corregida pasa 10 de 10 (control posterior a la mutación). Criterio de fiabilidad aplicado: el de la aclaración de H3 (falla en 3 de 3). Con 7 de 10 no se cumple. El rebatimiento aporta el intento de subir la contienda (10→20 llamadas, 24→80 reservas, 4 productos: 2 de 3; 40 llamadas: 0 de 3), pero no prueba que no sea posible repetir la carrera dentro de la prueba, que es la vía que indica la aclaración del orquestador (H3). | Que la prueba de liberaciones simultáneas falle en todas las ejecuciones (3 de 3 como mínimo) cuando se quita el orden de bloqueo de reservas, repitiendo la carrera dentro de la prueba si hace falta. No se pide un mecanismo concreto ni transacciones a mano. No se debe relajar ninguna aserción. |

Decisión sobre el rebatimiento de la parte 1: **mantenido**. Según la regla de `CLAUDE.md`, si el hallazgo se mantiene, decide la persona: esta ronda no lo da por cerrado.

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H4 (DAT-06: edición de migración aplicada) | Cerrado | La migración `20261129100000_t04_ciclo_reserva.sql` tiene los cuerpos de `confirm_reservation`, `cancel_reservation` y `release_expired_reservations` idénticos al texto de la ronda 1 (comparado con las copias de la ronda 1 del scratchpad, cuerpo a cuerpo). El cambio está en `20261129110000_t04_ronda2.sql`, con `create or replace function`, sin tocar firma ni grants. `db reset` sin errores (medido). |
| H1 (TST-01, criterio 4: varias vencidas del mismo producto) | Cerrado | Mutación `sum` → `max` en la función vigente (`20261129110000`, medida): `Tests 2 failed | 17 passed` (fallan la de H1 y la de 6b). Fichero completo sin mutación: `19 passed (19)`. |
| H2 (TST-01, criterio 5: cancelar caducada → RS010) | Cerrado | `cancel_reservation` tiene el cuerpo idéntico al de la ronda 2 (comparado, `diff` vacío); la mutación medida en la ronda 2 (`1 failed`) sigue siendo válida. No la repito por no haber cambiado el código. |
| H3 (TST-01, criterio 6: bloqueo de confirmación) | Cerrado | `confirm_reservation` tiene el cuerpo idéntico al de la ronda 2 (comparado); la prueba de 10 reservas no ha cambiado. La mutación de la ronda 2 (falla 3 de 3) sigue siendo válida. Concurrencia tres veces en verde (medido): `4 passed | 15 skipped (19)` en las tres. |
| H5 parte 2 (orden de bloqueo de productos) | Rebatimiento aceptado | Develop ha quitado la fase de productos. El razonamiento de 4 pasos se verifica abajo: el resultado (no hay interbloqueo) se sostiene, con dos correcciones de forma. |
| H5 parte 1 (fiabilidad de la prueba) | Mantenido | Ver H5 arriba. |

## Verificación del razonamiento de 4 pasos (Develop, parte 2)
Comprobado contra el código: `release_expired_reservations` de `20261129110000_t04_ronda2.sql` (fase 1 en bucle con `for update` sobre `order by r.id`, fase 2 con el `update` de productos en un único `with`), `confirm_reservation` y `cancel_reservation` (`20261129100000`: reserva con `for update`, después la actualización del producto), `reserve_stock` → `reserve_stock_checked` (`20261128150000_t03_ronda2.sql`: `perform ... for no key update` sobre el producto en `:128-134`; comprobación previa por clave de idempotencia en `:119-124`; `insert ... on conflict (shop_id, idempotency_key) do nothing` en `:141-144`; actualización condicional del producto en `:156-159`).

1. **Cada liberación bloquea primero todas sus vencidas, en orden de id, antes de tocar productos.** CORRECTO. La fase 1 es un bucle sobre `select ... order by r.id for update`; los productos solo se tocan en la fase 2.

2. **Dos liberaciones X e Y: sus `now()` son fijos; si comparten filas, Y espera en la fase 1; solo una puede tener bloqueos de productos a la vez; no hay ciclo entre liberaciones.** CORRECTO. El conjunto vencido de la que empieza después contiene las filas pendientes de la que empieza antes; mientras X no confirme, Y espera en la fase 1 sin tener ningún bloqueo de producto. Si X ya confirmó, sus filas no están pendientes y Y no las recoge (la re-comprobación de estado tras la espera lo garantiza). Como todas las liberaciones bloquean reservas en el mismo orden de id, no hay ciclo entre ellas en la fase 1, y ninguna llega a productos con otra liberación en curso sobre las mismas filas.

3. **Confirmar y cancelar bloquean la reserva y después el producto; liberar también bloquea reservas primero. Una transacción que tiene un producto nunca espera luego una reserva.** INCORRECTO COMO ENUNCIADO, sin ciclo real. `reserve_stock_checked` tiene un producto (`for no key update`, `:128-134`) y después puede esperar una reserva: si otra inserción en curso tiene la misma clave, el `on conflict` espera a que termine (`:141-144`). Contraejemplo concreto: R1 tiene el producto P y espera la inserción en curso Z de la misma clave. El ciclo no se cierra: Z ya ha pasado su bloqueo de producto (lo toma antes de insertar) y no espera a ninguna liberación. Por tanto el resultado se sostiene, pero el enunciado no.

4. **`reserve_stock` bloquea el producto y después inserta; su única espera sobre una reserva ajena sería un conflicto de clave única con una fila que una liberación tiene bloqueada; eso exige una clave ya vencida al insertar.** CORRECTO EN LA CONCLUSIÓN, MECANISMO INEXACTO. Una reserva vencida y confirmada está visible para la comprobación previa por clave (`:119-124`), que la devuelve sin insertar; no llega al `insert`. El único conflicto que espera es con una inserción **en curso**, y una liberación no puede tener bloqueada una fila no confirmada (solo bloquea filas visibles). La edad de la reserva no es la condición: la condición es que la fila esté confirmada y sea vencida. La conclusión (sin interbloqueo) se mantiene.

**Resultado**: el rebatimiento de la parte 2 se acepta. Se quita la fase de productos sin pérdida de seguridad frente a interbloqueo, y el hallazgo H5 parte 2 se da por cerrado. Lo que queda abierto es la parte 1.

## Criterio 6b, medido por mí
- Sin el orden de bloqueo de reservas (mutación sobre la versión vigente): `-t liberaciones` falla en 7 de 10 ejecuciones (con `40P01`); pasa en 3.
- Con la versión vigente: 10 de 10 ejecuciones en verde, sin `40P01` (controles tras restaurar).
- Suma de lo devuelto, stock liberado una vez y estado de la vigente: comprobados por la propia prueba, que pasa.
- Criterio 6b con exactamente 5 llamadas: no medido por separado (la prueba usa 20 llamadas sobre 80 reservas).

## Ronda 3: cambios de Develop revisados
- **Prueba 6b (liberaciones)**: en la ronda 2 usaba 10 llamadas y 24 reservas en dos productos (A y B) con las aserciones de suma, stock de A y B, estado de la vigente y ausencia de error. Ahora: 20 llamadas, 80 reservas, cuatro productos (A, B, C y D). Las aserciones de la ronda 2 se conservan (siete `expect` en el bloque; el de error y el de suma siguen) y se añaden stock de C y D. El título cambia. No se ha quitado ni relajado ninguna aserción.
- **Migración 20261129100000**: texto de la ronda 1 (ver H4).
- **Migración 20261129110000**: solo `release_expired_reservations`, sin grants nuevos (los conserva `create or replace`).
- **Tipos**: `database.types.ts` regenerado y comparado: idéntico (`cmp` vacío). El diff de `database.types.ts` no ha cambiado respecto a la ronda 2 (43 líneas).

## Directrices recorridas (ronda 3: todas las que aplicaban)
- **SEG-01**: sin `sb_secret_`, `service_role`, contraseñas ni JWT en las migraciones, las pruebas nuevas ni los tipos (conteos a cero).
- **SEG-02**: sin cambios en el servidor; las pruebas de otra tienda y sin sesión siguen en verde en el fichero completo.
- **SEG-05**: sin errores nuevos que lleguen al usuario.
- **SEG-06**: `release_expired_reservations` sigue `security definer`, `set search_path = ''`, con la comprobación de tienda.
- **DAT-01**: sin cambios de tablas ni de políticas (no re-medido en `pg_policies`).
- **DAT-02**: fichero completo `19 passed` (aislamiento y control positivo).
- **DAT-03**: concurrencia tres veces en verde.
- **DAT-05**: no aplica.
- **DAT-06**: cumplida tras H4 (migración aplicada intacta; cambio en migración nueva).
- **TST-01**: H1, H2 y H3 cerrados; H5 parte 1 abierto (mantenido); H5 parte 2 cerrado por el cambio de diseño.
- **TST-02**: sin `.skip`, `.only` ni `.todo`; sin `as any`, `@ts-ignore` ni `eslint-disable`; ninguna aserción quitada ni relajada (ver arriba).
- **TST-03**: pruebas nuevas de H1 y H2 con control de «sí lo propio» (reserva vigente y stock).
- **TST-04**: dos ejecuciones completas de `npm run verify` (`LIMPIO`, 97 pruebas cada una); fichero completo también medido.
- **TST-05**: sin `service_role` en `tests/`.
- **COD-01**: `LIMPIO` (dos veces).
- **COD-02**: sin `any`, `@ts-ignore` ni desactivación de lint en los ficheros nuevos.
- **COD-05, COD-06**: sin `console.log`; sin `catch` nuevos.
- **REP-01**: cambios de Develop: `20261129100000` (restaurada), `20261129110000` (nueva), `tests/db/ciclo-reserva.test.ts`. `CLAUDE.md` y `docs/tareas.md` son del orquestador.
- **REP-02**: `package.json` sin cambios.

## No probado
- Repetir la carrera dentro de la prueba de liberaciones para conseguir 3 de 3 (no lo he intentado: es la propuesta de la aclaración del orquestador, y la decisión es de la persona si Develop no la aplica).
- Criterio 6b con exactamente 5 llamadas.
- Interbloqueos con más de 20 llamadas, o mezclando liberaciones con confirmaciones sobre los mismos productos (no medido bajo carga; el razonamiento de los pasos 2 y 3 cubre el caso, sin prueba).
- Pasos 2 y 3 del razonamiento: verificados leyendo el código y con la mutación medida; no hay prueba que los demuestre.
- `pg_policies` (DAT-01) y el bundle (SEG-04): no re-medidos.
- La mutación de la fase de productos (quitada por Develop) no se ha medido sobre la versión vigente: no existe ya.
