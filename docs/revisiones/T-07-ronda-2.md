# Revisión T-07 · ronda 2 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` tres veces seguidas, sin ninguna otra ejecución mía en paralelo → `LIMPIO` las tres (`Test Files 41 passed (41)`, `Tests 396 passed (396)`; salidas en `scratchpad/testing/r2-verify-{1,2,3}.txt`) · Supabase local: en marcha · HTTP con `next dev` y con `next build` + `next start` en el puerto 4100 (ambos parados) · mutaciones en un worktree temporal (retirado).

Motivo del RECHAZADO: **H4 sigue abierto** (1 de 8 ejecuciones aisladas de la prueba de caducidad superó el límite de 10 s, con 10 095 ms; ver H4) y **H3 sigue abierto** con evidencia nueva (el aviso no llega al HTML en `next start`, en ningún formulario). La decisión del orquestador sobre H3 (deuda cruzada) está recogida abajo; no la rebajo en esta revisión.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H3 | UX-01 (error asociado al campo y anunciado) | M | Medido por mí en dos modos, envío nativo, campos vacíos o inválidos (ver «Medidas de H3»). En `next start` (puerto 4100): login con contraseña errónea, `/reservas` con cantidad `0` y `/productos/nuevo` con stock `abc` dan 200, `role="alert"` visible 0, `aria-invalid="true"` visible 0, y el texto solo en el payload RSC. En `next dev`, los mismos tres dan `role="alert"` visible 1–2 y el texto en el HTML. Coincide con la medición del orquestador y de Develop. **La decisión del orquestador (deuda cruzada, fuera de UX-01) no tiene aquí un argumento que yo pueda verificar**: la premisa «no es nuestro código» no está demostrada; lo medido es que el mismo código se comporta distinto según el modo. Lo que sí es firme: en producción, un usuario sin JavaScript no ve ningún aviso de error en ningún formulario de la app. | Decisión de la persona (no del agente): o se da una causa demostrada y documentada de plataforma, o el aviso debe llegar al HTML en `next start` en `/reservas`, `/productos` y el login. Hasta entonces, UX-01 queda sin cumplir en el envío nativo y la decisión se anota como excepción escrita, no como cumplimiento. |
| H4 | TST-04 (determinismo) y COD-01 (`LIMPIO` fiable) | M | Prueba aislada «confirming a reservation whose time is up…» repetida: 1 697 ms, 1 127 ms, **10 095 ms (FAIL, timeout de 10 s)**, y después 1 283, 1 189, 1 303, 1 367, 1 049 ms (`--reporter=verbose`). La mejora de la ronda 2 es real (antes ~4 s por prueba; ahora ~1,2 s típicos), pero **el timeout reaparece**: 1 de 8. El coste medido del CLI (`node_modules/.bin/supabase.cmd db query`, 8 llamadas): 1 475–2 541 ms, sin valores de 8 s, así que el CLI no explica por sí solo el 10 s. Causa del fallo **no identificada** (no reproducida en el CLI aislado). | Localizar la espera que produce el 10 s (instrumentar cada paso: `reserve`, `backdate`, `confirm`) y eliminarla, o que la prueba no pueda pasar de 10 s por una espera externa. Después, 20 ejecuciones aisladas sin timeout. |
| m-nuevo | TST-02 (no debilitar) | m | El cambio de `TZ: "UTC"` en `vitest.config.mts` afecta al proyecto `unit` entero (todo pasa). Ninguna aserción quitada en las pruebas de fecha ni en `reservation-format.test.ts` (solo cambia el título de la prueba: «… whatever the host zone is»). El cambio de `catalog.ts` (binario local en vez de `npx`) es la misma versión: `node_modules/.bin/supabase.cmd --version` = `3.4.0` = `npx --no-install supabase --version`. | Ninguna acción obligatoria; anotar que `LOCAL_CLI` depende de `process.cwd()` (si vitest se lanza desde otra carpeta, la ruta falla con un error de ejecución, no en silencio). |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (M): sin prueba de lista de pedidos entre tiendas | **Cerrado** | Prueba nueva `reservas-datos.test.ts:91` («the orders list shows each shop only its own orders…»): con ambos lados, `[aliceOrder]` y `[bobOrder]`. Mutación en el worktree (`listConfirmedReservations` filtra `pending`): `× the orders list shows each shop only…` y `× confirming turns the reservation into an order…` → `Tests 2 failed | 12 passed`. Original: `Tests 14 passed (14)`. |
| H2 (M): fecha dependiente de la zona del host | **Cerrado** | `vitest.config.mts` (proyecto `unit`, `env: { TZ: "UTC" }`). Mutación (sin `timeZone`), host Madrid: `× shows the Madrid day… whatever the host zone is` → `Tests 1 failed (1)`. Mutación con `TZ=Europe/Madrid` forzado en el comando: también `1 failed`. Original: `1 passed` en ambos casos. |
| H3 (M): aviso sin HTML en envío nativo | **No cerrado** | Ver H3 arriba y «Medidas de H3». Decisión del orquestador: deuda cruzada; no aceptada por esta revisión sin decisión de la persona. |
| H4 (M): timeout de «time is up» | **No cerrado** | Ver H4 arriba: 1 timeout de 10 095 ms en 8 ejecuciones aisladas. Tres `verify` seguidos en `LIMPIO` no bastan para cerrar un fallo intermitente de causa desconocida. |
| m1 (m): guarda de sesión sin prueba propia | **Cerrado** | Prueba nueva `reservas-datos.test.ts:111` («every function refuses without a session and makes no call to the database»), con `vi.spyOn(anon, "rpc")` y `"from"`. Mutación (guarda quitada en `reserveStockFromForm`): `× every function refuses… expected "rpc" to not be called… 1 failed | 13 passed (14)`. Original: 14/14. |
| m2 (m): control positivo en la prueba de pendientes | **Cerrado** | `reservas-datos.test.ts:234`: dentro de la misma prueba, `expect(ownPending…).toBe(true)` antes de la comprobación del otro usuario. |
| m3 (m): sin `loading.tsx` | **No aplica por decisión del orquestador** (`docs/tareas.md`, decisiones tras la ronda 1). No lo cuento como cumplido ni como fallo. «Cargando…» sin medir en navegador. |
| m4 (m): avisos de lint | **Cerrado** | `npm run verify` de las tres ejecuciones: sin líneas de lint (ni `problems` ni `warning`). |

## Medidas de H3 (la pedida por el orquestador)
Qué medí en la ronda 1 y en qué modo, y la corrección: **en la ronda 1 afirmé «login erróneo → message in HTML text: true» en `next start`**. Eso fue un error de medición mío: comprobé la respuesta completa, con los `<script>` del payload RSC incluidos, no el HTML visible. En producción el texto del login **no** está en el HTML visible; solo en el payload. La afirmación de la ronda 1 queda corregida aquí.

Medidas de esta ronda (sin JavaScript, script `scratchpad/testing/h3-probe.mjs`, más el `nativo-login.mjs` del orquestador):

| Caso | `next dev` (4100) | `next start` (4100) |
|---|---|---|
| Login, campos vacíos (`nativo-login.mjs`) | 200 · con script de orquestador: no repetido en dev | 200 · `role="alert"` visible 0 · `aria-invalid` visible 0 · `fieldErrors` en la respuesta: 1 (solo payload) |
| Login, contraseña errónea | 200 · `role="alert"` visible 1 · texto «Correo o contraseña incorrectos» en el HTML visible: **sí** | 200 · `role="alert"` visible 0 · texto en el HTML visible: **no** (solo en el payload) |
| `/reservas`, cantidad `0` (sesión de tgamma) | 200 · `role="alert"` visible 2 · `aria-invalid` visible 2 · texto visible: **sí** | 200 · 0 · 0 · texto visible: **no** |
| `/productos/nuevo`, stock `abc` | 200 · `role="alert"` visible 1 · `aria-invalid` visible 1 · texto visible: **sí** | 200 · 0 · 0 · texto visible: **no** |

Login correcto: 303 en los dos modos. Sin reproducir en navegador (no probado).

## Intentos de rotura que no encontraron nada
- **Verify, tres ejecuciones**: 41 ficheros, 396 pruebas, `LIMPIO` cada una, sin solapamiento con otra ejecución mía (ver «Ejecución de verify»).
- **Mutaciones H1, H2 y m1**: detectadas (ver tabla de ronda anterior).
- **Mutaciones de la ronda 1 (M1 a M8)**: no repetidas en esta ronda; solo se han repetido las que tocan lo cambiado (H1, H2 y m1). No afirmo nada sobre M1 a M8 sobre el código actual.
- **Orden y aislamiento de `tests/db/`**: el suite `db` completo pasa en las tres ejecuciones de `verify`; cada prueba crea sus usuarios.
- **HTTP con `next start`, reservas**: sin sesión → 307 a `/login` en `/reservas` y `/pedidos`; POST de reservar, confirmar y cancelar sin cookies → 307; con sesión → 200; `Producto no encontrado` para la tienda que no es dueña del producto. Registro de `next start`: sin líneas `⨯`.
- **Aislamiento de pedidos por HTTP**: la tienda B ve `/pedidos` vacío, sin el pedido de A.
- **Seguridad y alcance** (de la ronda 1, sin cambios relevantes en esta ronda): sin secretos en el diff ni en los ficheros nuevos; `service_role` ausente en `src/` y `.next/static`; sin `skip`/`only`/`todo`; `package.json` y migraciones sin cambios; RLS activo en todas las tablas de `public` (`pg_tables` con `rowsecurity = false` → 0, medido en la ronda 1).

## Ejecución de verify (lo pedido por el orquestador)
- Tres `npm run verify` completos, en secuencia, sin ningún otro proceso mío en paralelo (ni worktree, ni servidor, ni otra tanda de `tests/db/`). Las horas: 10:18:09–10:20:35, 10:20:35–10:22:32, 10:22:32–10:24:27.
- Última línea de cada una: `LIMPIO` · `Test Files 41 passed (41)` · `Tests 396 passed (396)`.
- **Ronda 1, el `NO LIMPIO`**: el fichero `verify-final.txt` se creó a las 09:34:49. Según mi registro, no hubo otra ejecución de base de datos mía en esa franja: las mutaciones con la base (y la última tanda de ellas) acabaron antes, y el servidor de producción que tenía levantado en el 4100 estaba parado antes de la ejecución. **Reconstruido a partir de los registros de la sesión, no de un reloj de la máquina**, así que lo digo con esa reserva. Aun así, el `NO LIMPIO` ocurrió sin solapamiento y sin que yo pueda reproducirlo ahora, lo que es la razón de que H4 siga abierto.

## Sobre las decisiones del orquestador (sin opinión sobre el fondo, solo lo medido)
- **H3, deuda cruzada**: la premisa de la decisión («el login sí lo pone en el HTML sin JavaScript») no se sostiene en `next start`; mi medición de la ronda 1 que la sostenía era errónea (ver arriba). Lo que la decisión necesita para ser correcta es una causa de plataforma demostrada; no la he encontrado en la guía instalada (`01-app/02-guides/forms.md`, `01-app/01-getting-started/07-mutating-data.md`: prometen que el formulario se envía sin JavaScript, no que el aviso se pinte en la respuesta). **Es una decisión de la persona**, con esta evidencia.
- **m3 (sin `loading.tsx`)**: no lo evalúo; decisión del orquestador.

## No probado
- H3 en navegador (sin Chrome): no visto en pantalla qué ve el usuario sin JavaScript.
- Causa del `NO LIMPIO` de la ronda 1 y del timeout de 10 095 ms de esta ronda: no identificada.
- Caducidad real por HTTP, concurrencia por HTTP (misma clave en paralelo), refresco de token, teclado, foco visible y «Cargando…».
- Comprobación de `updated_at` frente al valor almacenado (solo al minuto, medido en la ronda 1).
- Vercel y producción real: fuera de esta tarea.
