# Revisión T-07 · ronda 3 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` tres veces seguidas, sin nada mío en paralelo (11:37–11:43): **1.ª `NO LIMPIO`**, 2.ª y 3.ª `LIMPIO` (ver «Ejecución de verify») · Supabase local: en marcha (`supabase_db` sano, `supabase_vector` en bucle de reinicio desde antes de esta ronda, `supabase_edge_runtime` parado; no reiniciado por mí) · HTTP: no medido en esta ronda (sin servidor levantado; el puerto 4100 está libre).

Motivo del RECHAZADO: **H3 sigue abierto** (traspasado a T-08 por decisión de la persona, no cumplido) y **H4 sigue abierto** (la ejecución completa del oráculo volvió a dar un timeout de 10 s, esta vez en otra prueba que usa el mismo paso de atrasar el tiempo). Ver «Sobre la gradación».

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H3 | UX-01 (error asociado al campo y anunciado) | M | **Traspasado a T-08 por decisión de la persona** (`docs/tareas.md`, «Resultado de la investigación (ronda 3) y decisión de la persona»). Lo medido en la ronda 2 sigue vigente: en `next start` los formularios de login, `/reservas` y `/productos/nuevo` dan `role="alert"` visible 0 en envío nativo. No he reproducido el experimento X3 de Develop (`cacheComponents` desactivado): no construí ese worktree; lo tomo como dato de Develop, no como medida mía. | Lo cierra T-08 (criterio 2 de T-08 con HTTP en `next build` + `next start`). Hasta entonces T-07 no cumple UX-01 en el envío nativo. |
| H4 | TST-04 (determinismo) y COD-01 (`LIMPIO` fiable) | M | **Nuevo timeout en el oráculo**: `npm run verify`, primera de las tres ejecuciones seguidas (11:37–11:39): `× an expired reservation leaves the pending list when it is loaded, and its stock is available again 10010ms` y `TestTimeoutError: Test timed out in 10000ms`. Salida en `scratchpad/testing/r3-verify-1.txt`. Ejecuciones completas de `verify` con un timeout en las pruebas de caducidad: **2 de 8** (ronda 1, `NO LIMPIO` con la de «time is up»; ronda 3, esta). Ejecuciones aisladas de «time is up» con timeout: **1 de 28** (ronda 2, 10 095 ms; más las 20 de esta ronda, sin fallo). Medidas por pasos (16 ejecuciones aisladas instrumentadas, en un worktree temporal): total del cuerpo 1 206–2 202 ms; llamada al CLI de atrasar 982–1 834 ms; ningún paso de más de 1 900 ms. **El tiempo que falta hasta 10 s no aparece en ningún paso medido** y la causa no está identificada. Lo que sí se ve: los dos timeouts de verify afectan a pruebas que atrasan el tiempo con el CLI, y en verify la prueba falla aunque el resto del suite pase. | Identificar la espera de los ~8 s que no aparece en los pasos (p. ej. un bloqueo en la base que solo aparece con el suite completo, o el propio CLI en un momento concreto) y eliminarla. Mientras no se localice, H4 no puede darse por cerrado: el oráculo ha fallado con un timeout en 2 de 8 ejecuciones completas. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (M): pedidos entre tiendas sin prueba | **Cerrado** (ronda 2) | `tests/db/reservas-datos.test.ts`, «the orders list shows each shop only its own orders…»: en esta ronda sigue en verde en las tres `verify` (salvo la prueba de caducidad de la 1.ª, distinta). Mutación de la ronda 2 no repetida. |
| H2 (M): zona de Madrid | **Cerrado** (ronda 2) | `vitest.config.mts` `env: { TZ: "UTC" }`; sin cambios en esta ronda. |
| H3 (M): aviso sin HTML en el envío nativo | **Abierto, traspasado a T-08** | Ver tabla de hallazgos. Medida mía de ronda 2 (`next start`): 0 de 4 formularios con aviso visible. |
| H4 (M): timeouts en pruebas de caducidad | **Abierto** | Ver tabla de hallazgos. Nuevo timeout en la 1.ª `verify` de esta ronda. |
| m1 (m): guarda de sesión sin prueba | **Cerrado** (ronda 2) | `reservas-datos.test.ts`, «every function refuses without a session…»; prueba en verde en las tres `verify`. |
| m2 (m): control positivo en la prueba de pendientes | **Cerrado** (ronda 2) | `reservas-datos.test.ts`, «a user of another shop never sees…» con el control dentro de la prueba. |
| m3 (m): sin `loading.tsx` | **No aplica** (decisión del orquestador, `docs/tareas.md`) | No cuento ni como cumplido ni como fallo. |
| m4 (m): avisos de lint | **Cerrado** (ronda 2) | Sin líneas de lint en las tres ejecuciones de `verify` de esta ronda. |
| m-nuevo (m): `LOCAL_CLI` depende de `process.cwd()` | **Cerrado** (ronda 3) | `tests/db/support/catalog.ts`: `REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url))`; la ruta ya no depende del directorio de arranque de vitest (medido por lectura del código; no probé lanzar vitest desde otra carpeta). |

## Sobre la gradación (lo que decido y lo que no)
- **H3**: abierto y de gravedad M. La decisión de la persona de traspasarlo a T-08 es una decisión de alcance que no me corresponde: **no la cuento como cumplimiento**. Por mis reglas, un M abierto deja la revisión en RECHAZADO. Si la persona quiere aprobar T-07 con H3 en T-08, tiene que aceptarlo por escrito como excepción de T-07; yo no lo acepto en esta revisión.
- **H4**: abierto de gravedad M. Con el oráculo fallando por timeout en 2 de 8 ejecuciones completas, no puedo dar `LIMPIO` como fiable. Tres `verify` seguidos, uno de ellos `NO LIMPIO`, no bastan.
- **Por qué no es suficiente cerrar H4 con mediciones limpias**: 20 aisladas y 16 instrumentadas sin fallo son evidencia de que el fallo no es constante, no de que la causa esté eliminada: en la ronda 2 ya hubo un timeout aislado entre 8 ejecuciones, y en esta ronda uno en el suite completo.

## Ejecución de verify (la pedida)
- Tres `npm run verify` completos, en secuencia, sin nada mío en paralelo (worktree temporal retirado antes; servidor en 4100 no levantado). Horas: 11:37:19–11:39:46, 11:39:46–11:41:37, 11:41:38–11:43:14.
- 1.ª: `NO LIMPIO` · `Test Files 1 failed | 40 passed (41)` · `Tests 1 failed | 395 passed (396)` · la prueba fallida: «an expired reservation leaves the pending list when it is loaded, and its stock is available again» (timeout de 10 s).
- 2.ª: `LIMPIO` · `Test Files 41 passed (41)` · `Tests 396 passed (396)`.
- 3.ª: `LIMPIO` · `Test Files 41 passed (41)` · `Tests 396 passed (396)`.
- Salidas: `scratchpad/testing/r3-verify-{1,2,3}.txt`.

## Veinte ejecuciones aisladas de «time is up» (la pedida)
Comando: `vitest run --project db tests/db/reservas-datos.test.ts --reporter=verbose -t "time is up"`, una tras otra, sin nada mío en paralelo, 11:25–11:28. Duraciones de la prueba (ms): 3118, 3056, 3291, 3328, 3625, 3173, 2928, 3506, 2818, 2837, 2804, 2783, 2785, 3050, 2836, 2805, 2784, 2996, 2815, 2911. Las 20: `Tests 1 passed | 13 skipped`.

## Ejecuciones con duración por pasos (temporal, en worktree, retirado)
Copia temporal de la prueba con cronómetro por paso, solo en el worktree del scratchpad, nunca a la vez que el árbol principal. 26 ejecuciones aisladas en total; las 16 con salida por pasos capturada se resumen aquí (en ms). Las otras 10 se ejecutaron sin captura de la salida por pasos (solo se vio «Tests 1 passed»). La tabla muestra la más lenta de las 16 y dos normales:

| Ejecución | registro | alta usuario | alta tienda | alta producto | reservar | **CLI (atrasar)** | confirmar | listar | stock | total prueba |
|---|---|---|---|---|---|---|---|---|---|---|
| 11:35:49 (la más lenta de las 16) | 11:35:49 | 158 | 43 | 16 | 64 | 1 834 | 19 | 54 | 12 | 2 202 |
| 11:35:20 (normal) | 11:35:20 | 113 | 28 | 10 | 17 | 1 015 | 14 | 30 | 4 | 1 234 |
| 11:36:45 (normal) | 11:36:45 | 114 | 51 | 9 | 15 | 1 049 | 14 | 43 | 7 | 1 305 |

Rango de las 16: total 1 206–2 202 ms; CLI 982–1 834 ms. Ninguna ejecución instrumentada superó 2,3 s. Los pasos de cuenta y de datos no pasan de 200 ms cada uno.

## Cambios de código de esta ronda
- `tests/db/support/catalog.ts`: solo la ruta del CLI (m-nuevo). Sin cambios en pruebas. La versión del CLI es la misma (`3.4.0`).
- Ningún cambio de código de H3 ni de H4 (correcto: H3 es de T-08 y H4 no tiene causa localizada).

## Intentos de rotura que no encontraron nada (lo que sí he medido en esta ronda)
- **Seguridad y datos (lectura sobre el árbol actual)**: `pg_tables` con `rowsecurity = false` en `public` → 0. Sin secretos en el código: ninguna coincidencia de `sb_secret_`, `service_role`, `SUPABASE_SERVICE` ni de `password = "…"` en los ficheros nuevos ni en el diff (las coincidencias de `docs/revisiones/` son el texto de mis informes anteriores). `git diff --stat -- supabase package.json`: vacío (DAT-06, REP-02).
- **TST-02**: ningún `.skip`, `.only` ni `.todo` en `tests/`.
- **Registro de `next start` de la ronda 2**: 0 líneas `⨯`.
- **Escala de los cambios de la ronda 2 y 3 en `vitest.config.mts`**: `TZ: "UTC"` solo en el proyecto `unit`; las tres `verify` pasan con él.

## No probado
- **H3**: el arreglo y su medida por HTTP son de T-08; el experimento X3 de Develop no lo he reproducido. Navegador: no probado.
- **H4**: la causa del timeout de 10 s no está localizada. Hipótesis no comprobada: el contenedor `supabase_vector` en bucle de reinicio (185 reinicios medidos con `docker inspect`, solo lectura) podría afectar al suite completo; no lo he correlacionado con los timeouts. La base de datos (`supabase_db`) no tiene reinicios y usa el driver `local`.
- **Esperas en la base**: no he medido bloqueos (`pg_stat_activity`) durante las ejecuciones; no lo hice por no tener un punto de medida fiable en el momento del fallo.
- **Caducidad real por HTTP, concurrencia por HTTP, refresco de token, teclado, «Cargando…»**: sin medir en esta ronda.
- **Vercel y producción real**: fuera de esta tarea.

## Reconstrucción de la ocupación de mi máquina (lo pedido)
- **Ronda 1, `NO LIMPIO` (`verify-final.txt`, creado 09:34:49)**: el servidor de producción en 4100 se paró antes del `verify`; el worktree de mutaciones estaba creado pero inactivo; no había otra ejecución de base de datos mía en esa franja según mi registro de la sesión. Reconstruido, sin reloj fiable.
- **Ronda 2, timeout aislado de 10 095 ms**: no había servidor en 4100 (parado a las 10:17); el `verify` de la ronda 2 había terminado antes; el worktree de la ronda 2 tenía `npm ci` ya completado y sin compilar; ningún otro proceso mío conocido en ese momento. Reconstruido.
- **Ronda 3, timeout en el `verify` 1.ª**: no había servidor en 4100 ni worktree activo; solo el `verify` en secuencia. Ningún proceso mío en paralelo.

## Ficheros de esta revisión
- Escrito: `docs/revisiones/T-07-ronda-3.md` (este informe).
- Temporales en `scratchpad/testing/` (`r3-verify-*.txt`, `r3-iso.log`, `r3-chain.log`).
- Worktrees temporales retirados (`git worktree list` muestra solo el principal).
