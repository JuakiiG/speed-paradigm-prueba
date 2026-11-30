# Revisión T-08 · ronda 2 · 2026-11-30
**Veredicto**: APROBADO
**Medido**: `npm run verify` × 3 seguidas con la sonda H4, sin nada en paralelo → `LIMPIO` en las tres (`Test Files 44 passed (44)`, `Tests 411 passed (411)`; 0 timeouts). Supabase local: en marcha (`supabase_vector` en bucle de reinicio, ajeno a esta revisión). HTTP: `next start` en el puerto 4100, medido en esta ronda para las filas de decisión y las roturas; parado al terminar.

## Hallazgos
Sin hallazgos B ni M. Observaciones (menores, no bloquean):

| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| O1 | (observación) | m | 4 líneas `Error: Invalid Server Actions request` en el registro de `next start` de la ronda 1; las causó mi propia petición fabricada sin los campos `$ACTION`. El registro de esta ronda: 8 líneas, 0 `⨯`, 0 `Error`. | Ninguno: no es un fallo de la app. |
| O2 | (observación) | m | En el envío nativo tras un error, la clave de idempotencia de la respuesta es distinta de la enviada (la página se vuelve a pintar y `randomUUID()` da otra clave). Con JavaScript se conserva. Evidencia de ronda 1: `hidden key in response vs sent: false`. | Ninguno. No contradice T-07 criterio 2 ni T-08 criterio 7: el reenvío del mismo formulario sigue apartando una sola vez (ronda 1: disponible 9 → 8), y la llamada rechazada no guarda nada. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (M, TST-01): envoltorio de `decideReservationAction` sin prueba | **Cerrado** | `tests/unit/envoltorios-reservas.test.ts` (9 pruebas, nuevas). Con M5 (intercambio confirmar/cancelar), fallan 3 pruebas; en la ronda 1 con M5 no fallaba ninguna (263 pasaban). |
| O1 (ronda 1) | Observación, sin cambio | Ver arriba. |
| O2 (ronda 1) | Observación, sin cambio | Ver arriba. |

## Lo medido en esta ronda
- **Diff de la ronda**: desde mi informe de la ronda 1 (13:46), sólo cambian `tests/unit/envoltorios-reservas.test.ts` (nuevo) y `src/app/(panel)/reservas/actions.ts`. Éste: `git diff --numstat` = `17 7`, igual que en la ronda 1; el ternario está en su orden correcto; `cmp` idéntico a la copia de Develop anterior a M5 (`develop-t08/actions.orig.ts`), y el `sha256` (primeros 16) es `aa6b432a53e4a32f`. Que la copia previa coincida con lo revisado en la ronda 1 se apoya en que la ronda 2 no cambió código de la app (entrega de Develop) y en el `numstat`. No tengo suma de comprobación de la ronda 1.
- **Lectura de la prueba nueva** (TST-02, TST-03, COD-02): sin `skip`/`only`/`todo`; sin `as`, `any` ni `@ts-ignore` en código (el único `as` está en un comentario); cada rama tiene su control positivo (la decisión aceptada llama a una sola función; la rechazada no revalida). Sin hallazgo.
- **Mutaciones** (worktree temporal con los cambios de T-08 y enlace de `node_modules` sólo para `vitest`; cada una restaurada desde el árbol principal, comprobada `identical`):

| Mutación | Resultado |
|---|---|
| M5: intercambiar confirmar/cancelar | fallan 3: «confirm calls the confirm function…», «cancel calls the cancel function…», «shows the refusal of the data layer…» |
| M6: decisión desconocida cae en cancelar (`if (false)`) | fallan 3: los tres «answers … with the generic message» (valor desconocido, vacío, campo ausente) |
| M7: sin revalidar `/pedidos` tras aceptar | falla 1: «revalidates the stock views and the orders…» |
| M8: `reserveStockAction` sin `redirect("/reservas")` | falla 1: «reserves with the form values and goes back to /reservas» |
| M9: sin `fieldErrors` en el error de reservar | falla 1: «returns the field errors, the message and the typed values…» |
| M10: el rechazo de la capa de datos no llega como mensaje | falla 1: «shows the refusal of the data layer…» |

Las seis están muertas por la prueba nueva.

- **Re-medición por HTTP** (`next start`, puerto 4100, sobre el build de esta ronda; medido con los usuarios de dos tiendas, `tocho` (A) y `tnueve` (B)):

| Caso | HTTP | role=alert | Texto |
|---|---|---|---|
| criterio 2: confirmar, reserva cancelada | 200 | 1 | «La reserva ya no está pendiente» |
| criterio 2: cancelar, reserva confirmada | 200 | 1 | «La reserva ya no está pendiente» |
| rotura: id de B, confirmar como A | 200 | 1 | «Reserva no encontrada» (B sigue pendiente) |
| rotura: id de B, cancelar como A | 200 | 1 | «Reserva no encontrada» (B sigue pendiente) |
| rotura: id inexistente (uuid válido) | 200 | 1 | «Reserva no encontrada» |
| rotura: id no uuid (`abc`) | 200 | 1 | «Reserva no encontrada» |
| rotura: `decision` = `delete` | 200 | 1 | «No se pudo registrar la decisión. Vuelve a intentarlo.» (B sigue pendiente) |
| rotura: sin sesión, id de B | 307 | 0 | → `/login` (B sigue pendiente) |
| control: B confirma su propia reserva | 200 | 0 | aparece en `/pedidos` de B |
| control de otros formularios: login vacío | 200 | 2 | «Escribe tu correo electrónico» / «Escribe tu contraseña» |
| control: `/productos/nuevo`, stock `abc` | 200 | 1 | «Escribe la cantidad como un número entero…» |
| control: `/reservas`, cantidad 0 | 200 | 1 | «Escribe una cantidad entera entre 1 y 10.000» |

Registro del servidor en esa sesión: 8 líneas, 0 `⨯`, 0 `Error`.

- **Ajuste de la medición**: B no tenía existencias de «Taladro Tnueve» (las ejecuciones anteriores las consumieron; disponible 0), así que su reserva pendiente existente sirvió como objetivo de la rotura, en lugar de crear una nueva. Esto no cambia el resultado: la rotura se mide sobre una reserva de B pendiente.

## Qué se da por medido en la ronda 1 y por qué
Repetidos en esta ronda: `verify` ×3 (la sonda y el oráculo son nuevos); criterio 2 en las filas de confirmar/cancelar y en controles de login, alta de producto y reservas (actions.ts cambió de mtime); intentos de rotura de confirmar/cancelar.

Dados por medidos en la ronda 1, sin repetir (el código que los cumple no ha cambiado; su mtime es anterior al de mi informe de la ronda 1, salvo `actions.ts` que está cubierto arriba):
- criterio 1 (configuración): `next.config.ts`, `layout.tsx`, `login/page.tsx`, `reservas/page.tsx`, `server.ts` sin cambios desde la ronda 1; prueba `configuracion-sin-cache-components.test.ts` incluida en `verify`.
- criterio 4 (acceso, 26 comprobaciones en cada modo): `proxy.ts`, `layout` y las páginas sin cambios; repetidas en la ronda 1 en `next start` y `next dev`.
- criterio 5 (dos tiendas): sin cambios en la capa de datos ni en las páginas; medido en la ronda 1 en ambos modos.
- criterio 6 (salir): `/salir` sin cambios; medido en la ronda 1 por HTTP.
- criterio 7 (clave de idempotencia y registro): medido en la ronda 1 en ambos modos; ningún cambio de la clave en esta ronda.
- criterio 10 (producto elegido, nativo): medido en la ronda 1; `reserve-form.tsx` sin cambios.
- criterio 8 (medida roja): línea base de HEAD medida en la ronda 1 (0 avisos en cinco casos).

Las directrices DAT (DAT-01 a DAT-06), SEG (SEG-01 a SEG-06), TST-04/05, COD-01/03/04/05/06, UX y REP se cubren con el `verify` de esta ronda (incluye las pruebas de base de datos y el build) y con lo medido en la ronda 1 para las partes HTTP. Sin cambios de esquema ni de `tests/db/` en esta ronda.

## No probado
- Navegador (Chrome): teclado, foco visible, «Cargando…» al navegar, retroceso tras «Salir», el documento de `/login` tras «Salir» en navegador.
- Refresco real del token caducado.
- Vercel (no aplica a T-08).
- Del criterio 4, no repetidas las 26 comprobaciones exactas; repetidas las de la ronda 1 en ambos modos.
- Del host durante los STALL de la sonda (20, 20 y 19: de arranque y de cierre); no medido el equipo.

## Limpieza
- Puerto 4100 (tras parar `next start`, PID 34744): `4100 libre`.
- `git worktree list`: `Z:/speed-paradigm-prueba b067f2f [chore/equipo-de-agentes]` (sólo el principal).
- `node_modules/next/package.json` del árbol principal: existe.
- `git status --short` del árbol principal: ver la salida copiada en la entrega del orquestador (incluye este informe, `docs/revisiones/T-08-ronda-2.md`, como entrada 21).
