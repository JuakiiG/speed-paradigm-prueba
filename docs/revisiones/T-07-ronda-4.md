# Revisión T-07 · ronda 4 · 2026-11-30
**Veredicto**: RECHAZADO
**Medido**: tres `npm run verify` seguidos con la sonda de diagnóstico (`h4-preload.mjs`): `LIMPIO` × 3 (`Test Files 41 passed (41)`, `Tests 396 passed (396)`). Después, ejecuciones completas de `npx vitest run` con la sonda, hasta una espera: 7 ejecuciones `396/396` y la 8.ª con **un timeout de 10 s** en `tests/db/ciclo-reserva.test.ts`. Supabase local: en marcha (`supabase_vector` en bucle de reinicio; `supabase_db`, `auth`, `kong` y `rest` sin reinicios). HTTP: no medido en esta ronda (puerto 4100 libre; no levanté servidor). Procesos míos antes de cada ejecución: ninguno conocido (ver «Procesos»).

**Por qué RECHAZADO**: H4 sigue abierto, de gravedad M. La espera ha vuelto a aparecer, ahora en una prueba de T-04 (`ciclo-reserva.test.ts`), no en `reservas-datos.test.ts`. Lo que la sonda muestra es coherente con una parada de todo el equipo durante unos 20 s, pero **no está demostrado** que sea la causa (ver «Análisis de la espera»). El fallo es un timeout, no un resultado de negocio incorrecto: no esconde fallos de contrato, pero impide dar `LIMPIO` como sello fiable.

**Aceptación de H3**: la persona aceptó por escrito (30/11) que T-07 se apruebe con H3 abierto y traspasado a T-08. Eso quita H3 del bloqueo de T-07. Lo registro abajo como abierto y traspasado, no como cumplido.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H4 | TST-04 (determinismo) y COD-01 (`LIMPIO` fiable) | M | Ejecución 8 de `npx vitest run` con la sonda (12:26–12:28 local, 11:26–11:28 UTC): `× libera solo las vencidas de la tienda; las vigentes y las de otra tienda no se tocan (control positivo y negativo) 10058ms`, `TestTimeoutError: Test timed out in 10000ms`, en `tests/db/ciclo-reserva.test.ts` (salida `scratchpad/testing/r4-hunt-8.txt`). Registro de la sonda (`h4-hunt-8.log`, UTC): sin ninguna petición completada entre 11:26:10 y 11:27:00; `STALL` en 12 ocasiones entre 11:26:40 y 11:26:59, con 5 procesos distintos silenciosos 6,0–6,8 s a la vez entre 11:26:57.9 y 11:26:58.5. Tras la parada, las peticiones vuelven con 4–566 ms (ningún `fetch` > 1 s en todo el registro). En `supabase_vector`, a las 11:26:36 UTC: «Listing currently running containers failed … Connection refused» al engine de Docker (`192.168.65.254:2375`). `supabase_db` en la ventana: solo errores de dominio esperados (`La reserva ha caducado`, `La reserva ya no está pendiente`), sin error de conexión ni de bloqueo. Fallo 1 de 11 ejecuciones completas con la sonda (3 de `verify`, 8 de `vitest`). Acumulado: 2 de 11 `verify` completos desde la ronda 1 (1 de 2 en la ronda 1, 0 de 3 en la ronda 2, 1 de 3 en la ronda 3, 0 de 3 en esta), más 1 de 28 ejecuciones aisladas de «time is up» (ronda 2). | Demostrar la causa: que la parada del equipo (o la indisponibilidad del engine de Docker) coincide con cada espera, con un registro del propio host (contador de latencia del sistema o del engine) y no solo con el de la sonda; o eliminar el origen de la parada en el entorno. Después, 20 `verify` seguidos `LIMPIO` con la sonda. La prueba y su límite de 10 s no se tocan. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (M): pedidos entre tiendas | Cerrado (ronda 2) | Prueba «the orders list shows each shop only its own orders…» en verde en las ejecuciones de esta ronda |
| H2 (M): zona de Madrid | Cerrado (ronda 2) | `vitest.config.mts` `TZ: "UTC"`, sin cambios |
| H3 (M): aviso sin HTML en envío nativo | **Abierto, traspasado a T-08 por aceptación escrita de la persona (30/11)** | `docs/tareas.md`, «Tras la ronda 3». No cerrado en T-07: UX-01 no se cumple en el envío nativo y queda para T-08. |
| H4 (M): timeouts en pruebas que atrasan el tiempo | **Abierto** | Tabla de hallazgos: nuevo timeout en `ciclo-reserva.test.ts` con parada del equipo en el registro |
| m1 (m): guarda de sesión | Cerrado (ronda 2) | «every function refuses without a session…», en verde |
| m2 (m): control positivo de pendientes | Cerrado (ronda 2) | «a user of another shop never sees…» con control dentro |
| m3 (m): sin `loading.tsx` | No aplica (decisión del orquestador) | No cuento como cumplido ni como fallo |
| m4 (m): lint | Cerrado (ronda 2) | Sin líneas de lint en las tres `verify` de esta ronda |
| m-nuevo (m): ruta de `LOCAL_CLI` | Cerrado (ronda 3) | `catalog.ts` resuelve la ruta desde `import.meta.url`; sin cambios en esta ronda |

## Ejecuciones con la sonda (lo pedido)
Procedimiento: `H4_LOG=<fichero> NODE_OPTIONS="--import file:///…/h4-preload.mjs" <comando>`, un fichero por ejecución; sin ningún proceso mío en paralelo; el repositorio no se tocó. Antes de cada ejecución registré los procesos `node|bash|vitest` visibles (`tasklist`): 6, 6 y 6 antes de las tres `verify`; 8, 5, 5, 8, 8, 8, 11 y 18 antes de las ocho `vitest run`. Ver «Procesos» sobre cómo leer esos números.

| Ejecución | Hora local (UTC −1 h) | Comando | Resultado | Líneas `STALL` | Líneas del registro (peticiones y STALL) |
|---|---|---|---|---|---|
| 1 | 12:12:38–12:14:12 | `npm run verify` | `LIMPIO` · 41/41 · 396/396 | 18 (todas al arrancar: 11:12:44–11:12:57 UTC y 11:14:10 UTC) | 1 153 |
| 2 | 12:14:12–12:15:42 | `npm run verify` | `LIMPIO` · 41/41 · 396/396 | 15 | 1 150 |
| 3 | 12:15:42–12:17:12 | `npm run verify` | `LIMPIO` · 41/41 · 396/396 | 18 | 1 153 |
| 4 | 12:17:38–12:18:46 | `npx vitest run` | 396/396 · exit 0 | — | — |
| 5 | 12:18:46–12:19:56 | `npx vitest run` | 396/396 · exit 0 | — | — |
| 6 | 12:19:56–12:21:05 | `npx vitest run` | 396/396 · exit 0 | — | — |
| 7 | 12:21:05–12:22:17 | `npx vitest run` | 396/396 · exit 0 | — | — |
| 8 | 12:22:17–12:23:24 | `npx vitest run` | 396/396 · exit 0 | — | — |
| 9 | 12:23:24–12:24:31 | `npx vitest run` | 396/396 · exit 0 | — | — |
| 10 | 12:24:31–12:26:22 | `npx vitest run` | 396/396 · exit 0 | — | — |
| 11 | 12:26:22–12:28:45 | `npx vitest run` | **1 fallo: timeout de 10 s en `ciclo-reserva.test.ts`** · 395/396 · exit 1 | 12, todas en la ventana 11:26:40–11:26:59 UTC | — |

Nota: las ejecuciones 4 a 10 y la 1 a 3 (de `verify`) se hicieron en secuencia. La ejecución 11 es la 8.ª de la tanda de `vitest run`; en la tabla aparece como la 11.ª ejecución de la sesión de la sonda. El recuento de ejecuciones (3 + 8 = 11) incluye la que falló.

## Análisis de la espera (ejecución fallida)
- **Dónde y cuándo**: `ciclo-reserva.test.ts`, prueba «libera solo las vencidas…»: 10 058 ms, a las 12:26–12:28 local. No tengo el instante exacto de inicio de la prueba dentro de la ejecución; lo que sí consta es que la ventana de silencio del registro (11:26:40–11:26:59 UTC) cae dentro del intervalo en que la prueba corría (en la ejecución, la prueba agota sus 10 s).
- **Secuencia de la sonda**: entre 11:26:10 y 11:27:00 UTC **no hay ninguna petición completada** en el registro (ni de la prueba que falló ni de ninguna otra). Las pausas del bucle de eventos empiezan en 11:26:40 (4,6 s), 11:26:46 (2,9 s), 11:26:52 (1,7 s), y el tramo 11:26:57–59 tiene cinco procesos distintos silenciosos a la vez durante 6,0–6,8 s. Las peticiones reanudan a las 11:27:00.984 UTC con 4–566 ms cada una; ninguna petición del registro supera 1 s.
- **Qué lo descarta como latencia de la base**: ninguna petición lenta registrada; el CLI no se registra aquí, pero el CLI medido en la ronda 3 (1 000–1 800 ms) y las peticiones de la prueba (2–8 ms) no explican 10 s; `supabase_db` no registra error de conexión ni bloqueo en esa ventana.
- **Qué lo sugiere (sin demostrarlo)**: la parada afecta a procesos de Node sin relación entre sí a la vez (incluidos los de vitest y los procesos de arranque de la sonda), y en el mismo minuto el engine de Docker deja de responder al colector `supabase_vector` (`Connection refused`, 11:26:36 UTC). La hipótesis es una parada del equipo o de la máquina virtual de Docker. **No he medido el estado del host** (CPU, memoria, E/S, suspensión) en esos segundos, así que la causa queda **sin demostrar**.
- **Lo que no puedo decir**: si la parada es la causa o la consecuencia de otro proceso del equipo (de otra sesión de Claude o del navegador, como indicó el orquestador); ni la hora exacta de inicio de la prueba; ni el `pid` del worker que la ejecutaba (ningún `fetch` de ese worker cae en la ventana).

## Procesos
- Al empezar la ronda tenía **ningún** proceso propio de servidor (puerto 4100 libre antes de cada ejecución). Las tanda de verify y de vitest corrieron en secuencia.
- Los `bash` que quedan en el equipo son procesos de bucles de espera de rondas anteriores (`until grep …; sleep`) que no he podido cerrar: un intento de listarlos con sus líneas de comando fue denegado por el clasificador de permisos, y no lo he forzado. **No puedo afirmar que no quede ninguno mío.** Lo que sí consta: no hay servidor ni worktree activos.

## Intentos de rotura que no encontraron nada
- Tres `verify` seguidos con la sonda: `LIMPIO` × 3, sin fallo de prueba.
- Siete `vitest run` completos con la sonda: 396/396 cada uno.
- Registros de `supabase_db`, `auth`, `kong` y `rest` en la ventana de la espera: ningún error de autenticación ni de API; `db` solo errores de dominio esperados.
- Reinicios de `supabase_vector`: 230 en total a la hora de la medición (solo lectura); no relacionados por ahora con la espera salvo por la coincidencia del error de conexión.

## No probado
- La causa de la parada: no medida en el host (CPU, memoria, Docker VM, suspensión del equipo).
- Si la espera aparece sin el colector `vector` en bucle (no lo he reproducido con Docker estabilizado).
- H3 y T-08: fuera de esta ronda, como acordó la persona.
- HTTP con `next start`: no medido en esta ronda.

## Postura para la persona (rechazo, en cuatro líneas)
1. Para **cerrar H4** hace falta una de estas dos cosas: demostrar la causa (registro del host en la ventana, o reproducirla con el colector `vector` parado) o estabilizar el entorno (Docker sin reinicios) y obtener **20 `verify` seguidos en `LIMPIO`** con la sonda activa. Con el equipo actual, 1 de 11 ejecuciones completas con la sonda ha fallado (y 2 de 11 `verify` desde la ronda 1).
2. **Riesgo de dejarlo abierto**: `npm run verify` deja de ser un sello fiable de «sin errores»; un timeout de 10 s no es un fallo de contrato, así que no oculta un defecto de negocio, pero sí puede marcar en rojo sin razón del código.
3. **Riesgo de aceptarlo como ruido del entorno**: el timeout vino dos veces en `verify` (una en ronda 1, una en ronda 3) y una en ejecución aislada (ronda 2), y ahora una en `vitest run`, en tres pruebas distintas (T-04 y T-07), y la causa no está demostrada; aceptarlo sin medir el host deja sin explicación un fallo que ya ocurrió en pruebas de dos tareas.
4. Mi recomendación de revisión, sin decidirla: T-07 **no** debería quedar aprobada como «verde reproducible» hasta que la persona decida entre estabilizar o demostrar la causa; si decide aceptar el riesgo, que lo escriba.

## Ficheros de esta revisión
- Escrito: `docs/revisiones/T-07-ronda-4.md` (este informe).
- Temporales en `scratchpad/testing/` (`r4-chain.log`, `r4-verify-*.txt`, `h4-r4-*.log`, `r4-hunt*.txt`, `h4-hunt-*.log`).
- Ningún cambio en el repositorio, ningún worktree, ningún servidor, ningún contenedor tocado.
