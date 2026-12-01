# Revisión T-08 · ronda 1 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` × 3 seguidas con la sonda H4 (última línea de cada una: `LIMPIO`; `Test Files 43 passed (43)`, `Tests 402 passed (402)`; 0 timeouts). Supabase local: en marcha (`supabase_db`, `auth`, `kong` y `rest` sanos; `supabase_vector` en bucle de reinicio, ajeno a esta revisión).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | TST-01 | M | `git grep` en `tests/` no encuentra `decideReservationAction` ni el mensaje «No se pudo registrar la decisión». Mutación M5 (en `src/app/(panel)/reservas/actions.ts`, se intercambian `confirm` y `cancel` en el ternario): `npx vitest run --project unit` → `Tests 263 passed (263)`, ninguna prueba falla. | Una prueba automática del envoltorio que fije el enrutamiento decisión → función (`confirm` → confirmar, `cancel` → cancelar) y el mensaje de decisión desconocida. Debe seguir el patrón de `tests/unit/envoltorios-productos.test.ts` (dobles de la capa de datos con `vi.mock`). Hay que comprobar que la prueba falla con M5. |

## Ronda anterior
Primera ronda: sin hallazgos previos.

## Comprobaciones de la entrega (criterios de T-08)

**Criterio 2 · envío nativo en `next build` + `next start` (puerto 4100), contando sin `<script>`**

| Formulario | HTTP | role=alert | aria-invalid | Texto visible |
|---|---|---|---|---|
| login, campos vacíos | 200 | 2 | 2 | sí |
| login, contraseña errónea | 200 | 1 | 0 | sí |
| alta tienda, nombre vacío | 200 | 1 | 1 | sí |
| /productos/nuevo, stock `abc` | 200 | 1 | 1 | sí |
| /productos/nuevo, SKU repetido | 200 | 1 | 0 | sí |
| ajuste, físico < reservado | 200 | 1 | 0 | sí |
| /reservas, cantidad 0 | 200 | 1 | 1 | sí |
| /reservas, stock insuficiente | 200 | 1 | 0 | sí («Disponibles ahora: 10») |
| confirmar, ya no pendiente | 200 | 1 | 0 | sí («La reserva ya no está pendiente») |
| cancelar, ya no pendiente | 200 | 1 | 0 | sí («La reserva ya no está pendiente») |

**Línea base roja** (HEAD `b067f2f`, con `cacheComponents: true`, mismo `next build` + `next start`, puerto 4100): login vacío, login erróneo, `/productos/nuevo` con `abc`, `/reservas` con cantidad 0 y `/reservas` con stock insuficiente: HTTP 200, `role="alert"` 0, `aria-invalid` 0 en los cinco. El criterio 8 se cumple en la medida.

**Rutas del build** (`verify`, tabla de `next build`): `/` ƒ, `/login` ƒ, `/pedidos` ƒ, `/productos` ƒ, `/productos/[id]` ƒ, `/productos/nuevo` ƒ, `/reservas` ƒ, `/salir` ƒ, `/_not-found` ○ (sin datos). Ninguna ruta con datos es estática.

**Criterio 4 · acceso** (`next start` y `next dev`, mismos resultados):
- Sin sesión: `/`, `/productos`, `/productos/nuevo`, `/productos/[id]`, `/reservas`, `/pedidos` → 307 a `/login`, 0 datos de tienda en la respuesta.
- `/login` sin sesión → 200, 0 datos.
- Con sesión: `/login` → 307 a `/`; `/`, `/productos`, `/productos/nuevo`, `/productos/[id]`, `/reservas`, `/pedidos` → 200.
- `POST /reservas` sin cookies (formulario de A) → 307 a `/login`; disponible antes y después: 8 → 8.
- Respuestas con datos: `cache-control: private, no-cache, no-store, max-age=0, must-revalidate` en `next start`; `no-store` en `next dev`. Sin `x-nextjs-cache` ni `age`.

**Criterio 5 · dos tiendas**: dos rondas alternando A y B sobre `/`, `/productos`, `/reservas`, `/pedidos`: 16 de 16 respuestas sin datos de la otra tienda, en `next start` y en `next dev`. Control positivo: A ve Martillo en `/pedidos` y B ve Taladro en `/pedidos`.

**Criterio 6 · salir**: `POST /salir` → 303 a `/login`, una cookie de sesión borrada (`max-age=0`). `/login` posterior sin cookies: 0 datos de la tienda. Medido por HTTP; el documento del navegador, no probado.

**Criterio 7 · clave de idempotencia**: dos `GET /reservas` → claves distintas, 36 caracteres. Reenvío del mismo formulario con la misma clave: disponible 9 → 8, una sola reserva. Registro: `next start` sin líneas `⨯`; `next dev` sin `⨯` ni mensajes de prerenderizado.

**Criterio 10 · producto elegido** (envío nativo): `/reservas` con stock insuficiente: la opción elegida sale marcada (`selected`) y la cantidad se conserva. Login erróneo: el correo se conserva. Alta de producto con SKU repetido: nombre con `<b>"x"</b>` conservado y escapado en el HTML (sin `<b>` crudo en el HTML visible).

**Intentos de rotura de confirmar/cancelar** (campos `$ACTION` reales de la página, `next start`):
- Id de reserva de B, como A, confirmar y cancelar → «Reserva no encontrada» (RS008); la reserva de B sigue pendiente.
- Id inexistente, id `abc`, id con espacios y en mayúsculas, y fichero en lugar de id → mismo mensaje RS008; no hay enumeración.
- `decision` desconocida o vacía → «No se pudo registrar la decisión. Vuelve a intentarlo.»
- Sin `decision` → mismo mensaje genérico. Sin `reservationId` → RS008.
- `reservationId` repetido → se usa el primero; no afecta a B.
- Sin sesión → 307 a `/login`.
- Control positivo: B confirma su propia reserva y aparece en sus pedidos.

**Aislamiento** (criterio 5): ver arriba; ninguna filtración.

**`tests/unit/cliente-solo-lectura.test.ts` (TST-02)**: el único cambio es quitar el simulacro de `next/server` (`connection`), que ya no se importa. No hay aserciones modificadas, ni `skip`/`only`/`todo`, ni umbrales. No hay debilitamiento.

**Mutaciones (TST-01)**, sobre un worktree temporal con los cambios de T-08 y `vitest run --project unit`:

| Mutación | Fichero | Resultado |
|---|---|---|
| M1: quitar `key={values.productId ?? ""}` del `<select>` | `reserve-form.tsx` | falla «keeps the chosen product after a refused reservation» |
| M2: no pintar el aviso (`{false ? …}`) | `pending-reservations.tsx` | falla «keeps the refusal visible when the reservation leaves the list» |
| M3: `cacheComponents: true` | `next.config.ts` | falla «turns cacheComponents off» |
| M4: `export const instant = false` en la página de login | `login/page.tsx` | falla «exports no `instant` segment config…» |
| M5: intercambiar confirmar y cancelar | `actions.ts` | **ninguna**: 263 pasan (ver H1) |

**No se ha mutado** la prueba de la lista de pendientes contra el componente antiguo (`DecisionForm`): ese componente ya no existe.

## Observaciones (no bloquean)
- **O1 (menor)**: mis primeras peticiones de prueba sin los campos `$ACTION` produjeron 4 `Error: Invalid Server Actions request` en el registro de `next start`. Lo causé yo con peticiones fabricadas. Los caminos legítimos no generan errores. No es un fallo de la app.
- **O2 (menor, observación)**: en el envío nativo tras un error, la clave de idempotencia de la respuesta es distinta de la enviada (la página se vuelve a pintar y `randomUUID()` da una clave nueva). Con JavaScript la clave sí se conserva. Evidencia: `hidden key in response vs sent: false` en el envío nativo. **No contradice criterios de T-07 ni de T-08**: T-08 criterio 7 pide que dos `GET /reservas` traigan claves distintas y que el reenvío del mismo formulario siga apartando una sola vez (medido: 9 → 8). T-07 criterio 2 pide que el reenvío no cree una segunda reserva (medido). La llamada rechazada no guarda nada, así que una corrección del formulario con la clave nueva no duplica.

## No probado
- Navegador (Chrome, teclado, foco visible, «Cargando…» al navegar, retroceso tras «Salir», el documento de `/login` tras «Salir» en el navegador): no probado en esta ronda.
- Criterio 4: medido un subconjunto de las 26 comprobaciones en cada modo (todas las rutas de la lista y `POST` sin cookies); no las 26 exactas del desarrollo.
- Refresco real del token caducado: no probado.
- Vercel: no aplica.
- H4 (timeouts): ninguno en las tres `verify` con la sonda. Los STALL de la sonda (18, 19 y 18) son de arranque y de cierre; no medido el host.
- Durante la revisión, un `npm ci` ejecutado en un worktree de línea base vació la carpeta `node_modules` del árbol principal (por un enlace de carpeta que apuntaba a él). Se restauró con `npm ci` desde el `package-lock` (0 vulnerabilidades). Las tres `verify` se midieron antes de ese incidente, con el árbol íntegro. Después de la restauración no se ha vuelto a ejecutar `verify`.
