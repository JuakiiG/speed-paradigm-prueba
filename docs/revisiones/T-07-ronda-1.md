# Revisión T-07 · ronda 1 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` en la última ejecución (`Test Files 41 passed (41)`, `Tests 394 passed (394)`); pero **una ejecución completa previa dio `NO LIMPIO`** (1 fallo: `confirming a reservation whose time is up…`, timeout de 10 s; ver H4) · Supabase local: en marcha · `tests/db/` completo 3 veces en verde (137/137 cada vez) · HTTP contra `next build` + `next start` en el puerto 4100 (parado al terminar).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | DAT-02 y criterio 7 de T-07 (listar sin sesión / otra tienda) | M | `grep -rn listConfirmedReservations tests/` → solo `tests/db/reservas-datos.test.ts:41` (sin sesión) y `:148` (dueño). Ninguna prueba llama a la lista de pedidos con un usuario de otra tienda. La única prueba de aislamiento de lectura del fichero es la de pendientes (`reservas-datos.test.ts:192`). Medido por HTTP (no sustituye a la prueba): usuario de Delta, `GET /pedidos` → 200, sin «Martillo», estado vacío, mientras Gamma tiene un pedido confirmado. | Prueba en `tests/db/` con dos tiendas: la de B lista pedidos y obtiene 0 de A; la de A ve su pedido (control positivo). Así el criterio 7 cubre la lista de pedidos como cubre la de pendientes. |
| H2 | TST-01 (la prueba debe fallar si se quita la implementación) | M | Mutación M2: se quita `timeZone: "Europe/Madrid"` en `src/lib/domain/reservation-format.ts`. `npx vitest run --project unit tests/unit/reservation-format.test.ts` con la zona del host = `Europe/Madrid` (desvío −60 min, medido con `Intl`): **1 passed** (la prueba no detecta el fallo). Con `TZ=UTC`: la mutada da **1 failed**, la original **1 passed**. La prueba solo garantiza la zona de Madrid en máquinas que no están en Madrid. | Que la prueba no dependa de la zona del host: fijar una zona distinta de Madrid para ese caso (p. ej. `TZ=UTC` en la prueba o en su configuración), de modo que quitar la zona explícita la haga fallar en cualquier máquina. |
| H3 | UX-01 (errores asociados al campo y anunciados) | M | Envío nativo (sin JavaScript) de `/reservas` con cantidad `0`: 200, el texto «Escribe una cantidad entera entre 1 y 10.000» aparece **solo** en el payload RSC (`self.__next_f.push(… "fieldErrors":{"quantity":"Escribe…"} …)`). En el HTML visible: 0 apariciones de `alert`, `aria-invalid` ausente, `aria-describedby` ausente. Igual en `/productos/nuevo` con stock `abc` (200, sin `role="alert"` en el HTML; el texto solo en el payload). El login sí pone el texto en el HTML. Las pruebas de `reserve-form.test.tsx` cubren el caso con JavaScript, no el nativo. | Decisión del orquestador: si el envío nativo entra en UX-01, el aviso del campo debe llegar al HTML (con `role="alert"` y `aria-invalid`) en `/reservas` y, por el mismo mecanismo, en `/productos` (T-06, aprobada sin detectarlo). Si no entra en el alcance, anotarlo como deuda cruzada y dejar de contarlo como cumplimiento de UX-01. |
| H4 | TST-04 (pruebas deterministas) y COD-01 (`LIMPIO` fiable) | M | Ejecución completa de `npm run verify` (salida en `C:\Users\Unknown\AppData\Local\Temp\claude\f212ba5423ab3a29\8f04edb7-e942-48bf-b085-8ce822f2d483\scratchpad\testing\verify-final.txt`, `NO LIMPIO`): `× confirming a reservation whose time is up is refused with its message and changes nothing 10006ms` (timeout de la prueba). En la misma tanda, `reservas-datos.test.ts` tardó 27 s (en las demás, ~9 s). En 4 ejecuciones aisladas del fichero y en 3 del suite `db` la prueba pasó (~4 s). Causa **no identificada**: no he podido reproducir el bloqueo. | Localizar la espera (bloqueo entre llamadas o tiempo de respuesta de Supabase local) y dejar la prueba determinista: sin depender del tiempo de respuesta, con su propio límite explícito y sin lentitud heredada de otra prueba. Después, tres `npm run verify` seguidos en `LIMPIO`. |
| m1 | SEG-02 / TST-01 | m | Mutación M7: se quita la comprobación de sesión al principio de `reserveStockFromForm` (`src/lib/data/reservations.ts`). `tests/db/reservas-datos.test.ts`: **12 passed (12)**. La base responde 42501 y el mensaje es el mismo, así que la guarda de la capa de datos no tiene prueba propia. | Que haya una prueba que falle si la capa de datos deja de comprobar la sesión antes de llamar a la base (o aceptar por escrito que la defensa es la base y anotarlo). |
| m2 | TST-03 | m | `reservas-datos.test.ts:192`: la prueba «a user of another shop never sees…» no tiene su control positivo dentro de la misma prueba (el control está en otra prueba del fichero). | Añadir el control («el dueño sí lo ve») dentro de esa misma prueba. |
| m3 | UX-02 | m | No hay `loading.tsx` en `src/app/(panel)/reservas/` ni en `pedidos/`. Los estados «Reservando…» y «Guardando…» sí existen. «Cargando…» al navegar no se ha medido (arrastrado de T-06, O1). | Estado de carga visible al navegar a `/reservas` y `/pedidos`, o decisión escrita de que no aplica. |
| m4 | COD-06 | m | `npm run verify` → lint `✖ 6 problems (0 errors, 6 warnings)`: `src/app/(panel)/reservas/actions.ts:37,41` y `tests/unit/reserve-form.test.tsx:38` (parámetros sin usar `_previous`, `_formData`). | Eliminar los avisos (p. ej. quitar los parámetros que no se usan). |

## Ronda anterior
Primera ronda: no hay hallazgos previos que cerrar.

## Intentos de rotura que no encontraron nada
- **HTTP, `next start` (puerto 4100), envío nativo, 38 comprobaciones**: sin sesión, `GET /reservas` y `/pedidos` → 307 a `/login`; `POST` de reservar, confirmar y cancelar sin cookies → 307 a `/login`, sin cambio de stock. Con sesión: `/reservas` y `/pedidos` → 200. Reenvío del mismo POST tres veces con la misma clave → 303 los tres; el disponible baja una sola vez (10 → 9). Cantidades `0`, `abc`, vacía, `10001` y `1.5` → 200 con «Escribe una cantidad entera entre 1 y 10.000». Producto `no-es-uuid` → «Elige un producto de la lista». Stock insuficiente → «No hay stock suficiente. Disponibles ahora: 3» sin cambios. Misma clave con otra cantidad → «Esa reserva ya se hizo con otros datos». Confirmar → 200, la reserva sale de pendientes y aparece en `/pedidos` como «Martillo … confirmado el 30 nov 2026, 9:18» (hora de Madrid, coincide con la hora de la medición). Cancelar → 200, el disponible vuelve de 7 a 9.
- **Aislamiento por HTTP**: usuario de otra tienda reserva el producto de Gamma → «Producto no encontrado» y sin cambios; confirma y cancela la reserva de Gamma con su formulario → «Reserva no encontrada»; su lista de pendientes no contiene las de Gamma; su `/pedidos` no contiene el pedido de Gamma.
- **Mutaciones (TST-01), en `scratchpad/testing/wt-T07` (worktree temporal, restaurado y comprobado con `cmp`; `reservas-datos.test.ts` vuelve a 12/12 al final)**:
  - M1 quitar tope 10.000 → `reservation-input.test.ts`: 2 failed. Detectada.
  - M3 quitar traducción RS009 → `data-errors.test.ts`: 1 failed. Detectada.
  - M4 clave aleatoria por llamada → `reservas-datos.test.ts`: 1 failed («the same key twice…»). Detectada.
  - M5 no liberar caducadas al listar → 1 failed («an expired reservation leaves…»). Detectada.
  - M6 sin cifra de disponible en RS003 → 1 failed («refuses more than the available stock…»). Detectada.
  - M8 la lista de pedidos filtra `pending` → 1 failed («confirming turns the reservation into an order…»). Detectada.
  - M2 y M7: ver H2 y m1 (no detectadas).
- **DAT-01**: `select count(*) from pg_tables where schemaname='public' and rowsecurity=false` → **0**.
- **DAT-03 / DAT-04 (pruebas de base de datos)**: `tests/db/` completo 3 veces, 137/137 en verde cada una (una de ellas solapada con otra ejecución mía; no cambió el resultado). Incluye la concurrencia de T-03 y la serie y ráfaga de la misma clave de T-07.
- **DAT-06 / REP-02 / REP-01**: `git diff` sobre `supabase/`, `docs/`, `CLAUDE.md`, `AGENTS.md`, `.claude/` → vacío; `package.json` sin cambios; el único fichero modificado es `product-form.tsx` (solo `export` de `Field`).
- **SEG-01**: búsqueda de `sb_secret_`, `service_role`, `SUPABASE_SERVICE`, `password = "…"` y URLs con credenciales en el diff y en los ficheros nuevos → 0 coincidencias.
- **SEG-04**: `service_role` ausente en `src/` y en `.next/static` → 0 coincidencias.
- **COD-02**: sin `any`, `@ts-ignore`, `eslint-disable` ni `as` en los ficheros nuevos → 0.
- **COD-04**: `@supabase` fuera de `src/lib/` solo en `src/proxy.ts` (ya existente, T-05).
- **TST-02**: sin `skip`, `only` ni `todo` en `tests/`.
- **SEG-05**: los errores desconocidos pasan por `failure()` y dan el mensaje genérico; no se encontró texto de Postgres en ninguna respuesta medida.
- **Registro de `next start`**: 0 líneas `⨯`.
- **COD-03**: `connection()` se llama antes de `crypto.randomUUID()` (`src/lib/supabase/server.ts:15`, `reservas/page.tsx:34`), como pide la guía instalada (`docs/01-app/03-api-reference/04-functions/connection.md`).

## No probado
- **Caducidad por HTTP**: solo cubierta por pruebas de base de datos (atrasar `expires_at` en las reservas de la prueba). No se ha medido una reserva caducada en la pantalla.
- **Concurrencia por HTTP** (dos peticiones simultáneas con distinta clave y stock justo): no medido por HTTP; cubierto por `tests/db/`.
- **Navegador, teclado, foco visible, modo oscuro y «Cargando…»**: sin navegador en esta revisión.
- **Refresco real del token de sesión**: no provocado.
- **Hora exacta de `updated_at`**: la fecha mostrada coincide con la hora de la medición al minuto; no se comparó con el valor almacenado. Se comprobó en las migraciones que solo `confirm_reservation` escribe `updated_at` de una reserva confirmada (ninguna prueba de otra vía la cambia).
- **Repetición de la ejecución completa de `verify` tras H4**: una ejecución completa posterior dio `LIMPIO` (`verify-final2.txt`); la causa de H4 no está identificada, así que una sola `LIMPIO` no cierra H4.
- **Vercel / producción**: fuera de esta tarea.
