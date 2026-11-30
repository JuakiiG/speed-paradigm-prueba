# Revisión T-09 · ronda 2 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas (árbol principal, HEAD `0d35c6a` + entrega sin confirmar) · Supabase local: en marcha

Tandas (`date` al inicio y al final; últimas tres líneas no vacías de cada una):
- Tanda 1: 15:00:31 → 15:02:11. `○  (Static)   prerendered as static content` / `ƒ  (Dynamic)  server-rendered on demand` / `LIMPIO`. `Test Files  44 passed (44)`, `Tests  416 passed (416)`.
- Tanda 2: 15:02:11 → 15:03:53. Mismas tres líneas. `Test Files  44 passed (44)`, `Tests  416 passed (416)`.
- Tanda 3: 15:03:53 → 15:05:27. Mismas tres líneas. `Test Files  44 passed (44)`, `Tests  416 passed (416)`.
- Ninguna tanda tuvo tiempo agotado en `tests/db` (H4 no apareció).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | TST-01 (cierra el m1 de la ronda 1 solo en parte) | M | Mutaciones propias sobre la capa de datos (`src/lib/data/reservations.ts`, conjunto de la línea 21 y uso de la línea 49), con las pruebas afectadas: **X1** (todo error es resultado desconocido): unit 17/17 verde, db 16/16 verde. **X2** (RS005 deja de ser rechazo final): unit 17/17, db 16/16. **X3** (RS003 tratado como desconocido): unit 17/17, db 16/16. Salida en `scratchpad/testing-t09-r2/mutaciones-r2.txt`. La prueba de `tests/db/` solo mira `resultUnknown` en el caso sin código (`tests/db/reservas-datos.test.ts:278`); las pruebas de envoltorio y de formulario sustituyen la capa de datos por un mock, así que ninguna lee la clasificación de un rechazo real de la base. Consecuencia de X2: el formulario conservaría una clave ligada a otros datos tras RS005 y el usuario quedaría bloqueado, que es justo lo que `actions.ts:28` dice evitar. | Que una prueba (en `tests/db/` o unitaria con el cliente real de la capa de datos) provoque un rechazo real de RS003, RS004 y RS005 con `reserveStockFromForm` y fije que `resultUnknown` no aparece en ninguno, y que un código no previsto sí lo fije a `true`. Debe fallar si cambia cualquiera de los tres casos. Roja obligatoria: se ve fallar contra la mutación. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| m1 · «keeps the same key after a refused reservation» | **Parcial**. La prueba retirada y las dos que la sustituyen leen el `FormData` que recibe la acción, y sus nombres dicen lo que comprueban. La política del envoltorio (X5, X6, X7) y la del formulario (X9) quedan fijadas: cada mutación rompe al menos una prueba. La clasificación por código de la capa de datos no queda fijada (X1–X3): ver H1. | `tests/unit/envoltorios-reservas.test.ts` («returns the field errors…», «shows the stock message…», «keeps the key of a call whose result is unknown…»); `tests/unit/reserve-form.test.tsx` («sends the page's new key…», «sends the key of an unknown-result call again…»). |
| Criterio 6 de T-09 (nuevo) | **Cumplido por pruebas; el caso desconocido no se mide por HTTP** (no provocable sin tocar la base). La rama nativa del caso desconocido usa la misma expresión del formulario que el error de campo, que sí medí (N1 y N2). | Ver mediciones y mutaciones abajo. |

## Mediciones por HTTP (mías; `next build` + `next start` en 3300; entrega aplicada en el árbol principal; usuario `tdosa` y una segunda sesión de ese mismo usuario)
Salida copiada de `scratchpad/testing-t09-r2/medicion-run2.txt`. La primera pasada (`medicion-run1.txt`) tuvo errores de mi guion (clave equivocada en N4, reserva equivocada en C1, mensaje RSC no leído) y no se usa; esta es la corregida.

| Caso | Camino | HTTP | Resultado medido |
|---|---|---|---|
| Sin sesión, GET `/reservas` | — | 307 | — |
| N1 cantidad 0 | nativo | 200 | 1 aviso; la clave enviada vuelve en el campo oculto (`claveEnviadaEnCampoOculto: true`) |
| N2 reintento con la clave devuelta, cantidad 2 | nativo | 303 | Una reserva nueva; disponible 10 → 8 |
| N3 stock insuficiente (50) | nativo | 200 | Aviso «Disponibles ahora: 8»; campo oculto con clave **distinta** de la enviada; selector 8 = cifra del aviso (criterio 2) |
| N4 RS005 (clave de N2 con cantidad 3) | nativo | 200 | Aviso «Esa reserva ya se hizo con otros datos»; campo oculto con clave distinta |
| J1 cantidad 0 | JS (`Next-Action`) | 200 | La clave enviada aparece 1 vez en la respuesta (eco en `values`) |
| J2 reintento con esa clave, cantidad 2 | JS | 200 | Reserva nueva (pendientes +1); disponible 6 |
| J3 stock insuficiente (50) | JS | 200 | Aviso «Disponibles ahora: 6»; la clave enviada aparece **0** veces (no hay eco) |
| Criterio 1, nativo | dos sesiones (A1 y A2) | 200 | A2 cancela la reserva; A1 confirma con la pantalla vieja: aviso «La reserva ya no está pendiente»; la fila rechazada sale de la lista (0); selector 6 tras el rechazo |
| Criterio 1, JS | dos sesiones | 200 | Mismo resultado: texto genérico de la decisión rechazada; la fila sale (0 apariciones); selector 6 |
| Criterio 2, JS | A1 con pantalla vieja tras consumir stock en A2 | 200 | «Disponibles ahora: 1»; selector 1: coinciden |
| Criterio 3, nativo | decisión desconocida | 200 | Aviso genérico; pendientes 9 → 9 |

Lectura: la clave vuelve en el campo oculto tras un error de campo (y así el reintento conserva la reserva), y se estrena tras un rechazo de la base (RS003 y RS005). El caso desconocido solo se mide por lectura y pruebas.

## Mutaciones (worktree temporal sobre HEAD con la entrega aplicada; cada una se restaura)
Pruebas afectadas: unitarias `envoltorios-reservas` y `reserve-form`; base de datos `reservas-datos`.

| Prueba | Qué cambié | Resultado |
|---|---|---|
| Mitad roja (mía) | `src` de HEAD + pruebas nuevas | unit: 5 fallos («shows the refusal…», «returns the field errors…», «shows the stock message…», «keeps the key…», «sends the key of an unknown-result…»), 12 pasan; db: 1 fallo («the retry with the same key…»), 15 pasan. Verde con la entrega: 17/17 y 16/16. |
| X1 | todo error es resultado desconocido | **no detectada** (unit 17/17, db 16/16) — H1 |
| X2 | RS005 sale del conjunto de rechazos finales | **no detectada** — H1 |
| X3 | RS003 entra como resultado desconocido | **no detectada** — H1 |
| X4 | la capa de datos no marca el resultado desconocido | detectada por db: «the retry with the same key…» (1 fallo) |
| X5 | el rechazo de la base también devuelve la clave | detectada por unit: «shows the stock message…» (1 fallo) |
| X6 | el resultado desconocido no devuelve la clave | detectada por unit: «keeps the key of a call…» (1 fallo) |
| X7 | el error de campo no devuelve la clave | detectada por unit: «returns the field errors…» (1 fallo) |
| X8 | el resultado desconocido no revalida | detectada por unit: «keeps the key of a call…» (1 fallo) |
| X9 | el formulario ignora la clave del estado (N2 de Develop) | detectada por unit: «sends the key of an unknown-result call again…» (1 fallo) |

Las mutaciones N1–N3 de Develop se corresponden con X6–X9 y X4, y las detecta. Las cinco de la ronda 1 no se repitieron: sus pruebas no han cambiado (`git diff` de la entrega no las toca).

## Juicio sobre retirar la prueba de m1 y cambiar «returns the field errors…»
- **Retirar** «keeps the same key after a refused reservation» no debilita la batería: su nombre afirmaba más de lo que comprobaba (m1), y las dos que la sustituyen fijan la política que antes no fijaba. X5, X7 y X9 lo demuestran.
- **Cambiar el valor esperado** de «returns the field errors…» (ahora incluye `idempotencyKey`) no es una relajación: la comparación sigue siendo `toEqual` exacto y pasa de exigir ausencia de clave a exigir su eco. El eco es necesario: tras un resultado desconocido la revalidación da una clave nueva (K2) y, sin eco, un error de campo posterior haría que el formulario enviara K2 aunque K1 ya estuviera guardada. X7 lo detecta. No es TST-02.
- Lo que sí debilita la batería es **lo que falta**: la clasificación por código de la capa de datos no tiene prueba que falle al cambiarla (H1). Por eso el veredicto es RECHAZADO, no por la prueba retirada.

## Intentos de rotura que no encontraron nada
- Reintento con la clave devuelta tras un error de campo (nativo y JS): una sola reserva; el stock baja una vez.
- Rechazo de stock y RS005 con clave nueva: la clave cambia en el campo oculto (nativo) y no vuelve en la respuesta JS (`claveEnviadaEnRespuesta: 0`).
- Dos sesiones del mismo usuario: confirmar tras cancelar en la otra sesión da el aviso, la fila sale y el selector se actualiza (nativo y JS).
- Decisión desconocida: no toca nada (pendientes 9 → 9).
- Sin sesión: GET `/reservas` → 307.
- Diff (7 ficheros, 197 líneas añadidas): sin `sb_secret_`, `service_role`, `SUPABASE_SERVICE`, `password=`, `postgres://`; sin `.skip`/`.only`/`.todo`; sin `any`, `as`, `@ts-ignore`, `eslint-disable` ni `console.`; sin cambios en `package.json`, `package-lock.json` ni `supabase/`.
- Prueba de `tests/db/` del criterio 6: la primera llamada a `reserve_stock` se ejecuta de verdad (el test afirma `stock_reserved` 2 tras la llamada perdida), y el reintento con la misma clave devuelve la reserva y aparta una vez; el control con clave nueva deja 4.

## No probado
- **Resultado desconocido por HTTP**: no provocable sin tocar la base, y no se ha tocado (regla). Cubierto por la prueba de `tests/db/` (X4 la detecta) y por las de envoltorio y formulario (X6, X8, X9).
- **Navegador real**: no hay. El envío JS se mide por HTTP con `encodeReply` del propio Next; la clave en el DOM con JavaScript solo la cubre jsdom.
- **Sesión no iniciada por HTTP**: no alcanzable sin una sesión caducada (el proxy redirige antes).
- **Orden simultáneo de dos reservas**: fuera del criterio de esta ronda; la cubre `tests/db/` sin cambios.
- **Criterio 10 de T-08 y criterio 7 de T-08** (claves distintas en dos GET de `/reservas`): no re-medidos en esta ronda; `src/app/(panel)/reservas/page.tsx` no está en el diff.
- **T-07 criterio 2** (doble envío simultáneo): no re-medido por HTTP en esta ronda; medido en la ronda 1 y cubierto por `tests/db/` sin cambios.
- **Observación fuera de criterio**: si el usuario recarga la página tras un resultado desconocido, la clave conservada se pierde (la página da una nueva). El criterio habla del mismo formulario reenviado, así que no cuenta como fallo; se anota por si una tarea posterior lo quiere cubrir.
- **Cifras de HEAD «antes»** de la entrega: solo la prueba roja (mitad roja) sobre el código de HEAD.
- **Limpieza**: nada escucha en el 3300; worktree eliminado y podado (`git worktree list` solo con el árbol principal); `node_modules/next/package.json` = 16.4.6 antes y después. Usuarios de prueba `tdosa` y `tdosb` creados en Supabase local (no se copian credenciales aquí).
