# Revisión T-09 · ronda 3 · 2026-11-30
**Veredicto**: APROBADO
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas (árbol principal, HEAD `0d35c6a` + entrega sin confirmar) · Supabase local: en marcha

Tandas (`date` al inicio y al final; últimas tres líneas no vacías de cada una):
- Tanda 1: 15:37:01 → 15:38:42. `○  (Static)   prerendered as static content` / `ƒ  (Dynamic)  server-rendered on demand` / `LIMPIO`. `Test Files  44 passed (44)`, `Tests  420 passed (420)`.
- Tanda 2: 15:38:42 → 15:40:30. Mismas tres líneas. `Test Files  44 passed (44)`, `Tests  420 passed (420)`.
- Tanda 3: 15:40:30 → 15:42:16. Mismas tres líneas. `Test Files  44 passed (44)`, `Tests  420 passed (420)`.
- Ningún tiempo agotado en ninguna tanda (ni en `tests/db` ni en otro sitio).

## Hallazgos
Ningún B ni M. Dos menores (no bloquean):

| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| m1 | TST-01 | m | Mutante M7 (`error.code ?? "RS005"`, código `undefined` tratado como rechazo final): unit 17/17 y db 20/20 pasan. La prueba de corte usa `code: ""`, y ese caso sí está cubierto por M7b (`error.code \|\| "RS005"`, db 1 fallo). `node_modules/@supabase/postgrest-js/dist/index.mjs:3612` y `:3629` (v2.119.2) construyen siempre `code: ""` en los fallos de transporte, así que `undefined` no llega de la librería. Salida en `scratchpad/testing-t09-r3/mutaciones-r3.txt` y `m7b-db.txt`. | Opcional: una prueba con un error sin propiedad `code` que fije `resultUnknown: true`. No bloquea. |
| m2 | TST-01 | m | RS001 y RS002 están en `RESERVATION_REFUSAL_CODES` sin prueba que dependa de ellos (mutante M8 pasa: unit 17/17, db 20/20). Son inalcanzables desde `reserveStockFromForm`: el experimento de abajo muestra que ninguna de las 28 entradas rechazadas por la app llega a `rpc`. Se juzga aceptable **por lectura y experimento**, pero el hecho «la validación corta antes de la base» no está en la batería. | Una prueba que fije que las entradas de `reservation-input.ts` que deben rechazarse no llegan a `reserve_stock` (con un espía sobre `rpc`), para que una regresión de la validación se vea. Tarea posterior. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (ronda 2) · TST-01 · clasificación por código de la capa de datos sin prueba que la fije | **Cerrado** | Mutantes M1–M6 detectados por `tests/db/reservas-datos.test.ts`, cada uno con su motivo (tabla de mutaciones abajo). M3 copiado: `expected true to be falsy` en la prueba de RS003. Las pruebas usan rechazos reales de la base (ver «Intentos de rotura»). |
| m1 (ronda 1) · «keeps the same key after a refused reservation» | **Cerrado** | Retirada en la ronda 2 y sustituida por dos pruebas que fijan la política; en esta ronda, la clasificación queda fijada por H1 (M1–M6). Resto: m1 de esta ronda (código `undefined`). |
| Criterios 1–3 y 6 de T-09 (por HTTP) | **Sin cambio** | `src/` es idéntico al de la ronda 2 (ver «Mecánica y src»); se apoya en `T-09-ronda-2.md`. |

## Mutaciones (worktree temporal `scratchpad/testing-t09-r3/wt`, mía; `node mutar-r3.mjs`; cada una se restaura y se compara con su copia)
Base del worktree: HEAD `0d35c6a` + la entrega aplicada con `git apply` (hash de `git diff -- src tests` igual al del árbol principal: `4cf10c681d1cc4e0c618db20fb42c308e10d84fcce8f112591d6acbf6ed8ee56`). Sin mutar: `tests/db/reservas-datos.test.ts` 20/20.

| Mutante | Qué cambié | Resultado |
|---|---|---|
| M1 | todo error es desconocido, incluido RS003 (dos ediciones) | unit 17/17 · **db 3 fallos** (17/20) |
| M2 | RS005 sale del conjunto de rechazos finales | unit 17/17 · **db 1 fallo** (19/20) |
| M3 | RS003 marcado como desconocido en su rama | unit 17/17 · **db 1 fallo** (19/20); motivo: `expected true to be falsy` |
| M4 | RS004 sale del conjunto de rechazos finales | unit 17/17 · **db 1 fallo** (19/20) |
| M5 | clasificación invertida (`has(...)` sin negar) | unit 17/17 · **db 4 fallos** (16/20) |
| M6 | código no previsto (`XX999`) tratado como rechazo final | unit 17/17 · **db 2 fallos** (18/20) |
| M7 | código `undefined` tratado como RS005 (`??`) | unit 17/17 · db 20/20 · **no detectado** → m1 |
| M7b | código vacío tratado como RS005 (`\|\|`) | db **1 fallo** (la prueba de reintento); motivo: `expected { ok: false, … } to match object { ok: false, resultUnknown: true }` |
| M8 | RS001 y RS002 salen del conjunto | unit 17/17 · db 20/20 · **no detectado** → m2 (inalcanzable, ver experimento) |
| X4 (ronda 2) | la capa de datos no marca el resultado desconocido | db **2 fallos** (retry y `XX999`) |
| X5 (ronda 2) | el rechazo de la base también devuelve la clave | unit **1 fallo** (`shows the stock message…`) |
| X6 (ronda 2) | el resultado desconocido no devuelve la clave | unit **1 fallo** (`keeps the key of a call…`) |
| X7 (ronda 2) | el error de campo no devuelve la clave | unit **1 fallo** (`returns the field errors…`) |
| X8 (ronda 2) | el resultado desconocido no revalida | unit **1 fallo** (`keeps the key of a call…`) |
| X9 (ronda 2) | el formulario ignora la clave del estado | unit **1 fallo** (`sends the key of an unknown-result call again…`) |

**Corrección a la ronda 2**: su X3 («RS003 fuera del conjunto») no era un mutante válido. RS003 se atiende en un `if (error.code === "RS003")` que retorna antes de mirar el conjunto, así que quitarlo del conjunto no cambia nada. El mutante real es M3 (marcar RS003 en su rama), que no estaba en la batería de la ronda 2 y ahora sí falla. H1 se cierra por M1–M6 (incluido M3), no por la X3 de entonces.

**Cobertura de la entrega**: las mutaciones X1–X3 que Develop reporta (todo error desconocido, RS005 fuera, RS003 como desconocido) corresponden a M1, M2 y M3 de esta tabla, y las tres se detectan. Los mutantes de envoltorio y formulario de la ronda 2 (X4–X9) siguen detectándose: no-regresión.

## Experimento: qué llega a la base por `reserveStockFromForm` (worktree, `tests/db/tmp-alcanzable.test.ts`, descartado)
Con un espía sobre `rpc` (salida en `scratchpad/testing-t09-r3/alcanzable-resultados.json`):
- **Entradas que la app rechaza: 28 de 28 sin llegar a `rpc`**. Cantidad: `0`, `00000`, `-1`, `1.5`, `1e3`, `10001`, `100000`, vacía, blancos, `abc`, `5x`, `+5`, `0x10`, dígito árabe `٥`, número `5` tipado, `null`, `undefined`. Clave: vacía, blancos, con blanco al final o al inicio, tabulador, salto de línea, 101 caracteres (ASCII y `é`), número, `null`, `undefined`.
- **Entradas límite que la app acepta: 9 de 9 aceptadas por la base** (`rpc` 1, `ok: true`, ningún RS001 ni RS002): `00005`, ` 7 `, `10000`, clave de 100 ASCII, de 100 `ñ`, de 100 emojis, con blancos internos, con ZWSP al inicio y al final.
- Clave con surrogate suelto (`"\ud800"`): alcanza la base, error sin código RS, `resultUnknown: true`, mensaje genérico. Solo alcanzable manipulando el campo oculto. No es criterio; se anota como observación.
- Ojo: la base recorta con `trim_blank_edges` (`supabase/migrations/20261128140000_t03_reservas.sql:6`), una clase que es subconjunto de los blancos que la app rechaza en los bordes, así que no puede cambiar la longitud de una clave aceptada por la app.

Conclusión: RS001 y RS002 **no pueden llegar a la base** por `reserveStockFromForm`. Se acepta como menor (m2).

## Pruebas nuevas: rechazos reales
- RS003, RS004 y RS005 se producen en la base real (no hay doble de la capa de datos): el mensaje «No hay stock suficiente. Disponibles ahora: 5» sale de `insufficientStockMessage`, que solo se invoca con el código RS003 de la base; «Producto no encontrado» y «Esa reserva ya se hizo con otros datos» son los mensajes que `translateDataError`/`failure` dan a RS004 y RS005 de la base.
- Los motivos de fallo de M2, M4, M5 y M6 no los copié de la salida (solo los de M3 y M7b). En esos cuatro, el mensaje no cambia y la única aserción que cambia es `resultUnknown`: deducido de la mutación, no copiado.

## Mecánica y src
- **`src/` idéntico al de la ronda 2**: comparé la parte de `src/` de `scratchpad/testing-t09-r2/entrega.patch` (parche de la ronda 2, 15:06) con `git diff -- src` de ahora: las dos son 116 líneas e idénticas (`cmp` OK). `git diff --stat -- src` (4 ficheros, 38 insertados, 7 borrados) igual que la ronda 2. **Me apoyo en la medición por HTTP de la ronda 2** (`T-09-ronda-2.md`, sección de mediciones, criterios 1–3 y 6): la misma entrega de `src/` y, como los cambios de esta ronda son solo pruebas, no hace falta repetirla. No la repetí.
- `tests/unit/` no cambia respecto de la ronda 2 (`diff` de los parches de `tests/`: solo la nueva `describe` y el parámetro `code = ""` del helper en `tests/db`).
- Líneas añadidas en `git diff -- src tests`: sin `sb_secret_`, `service_role`, `SUPABASE_SERVICE`, `password=`, `postgres://`; sin `.skip`, `.only`, `.todo`; sin `any`, `as`, `@ts-ignore`, `eslint-disable`, `console.`. Sin cambios en `package.json`, `package-lock.json` ni `supabase/` (`git diff --stat` vacío). Las cuatro líneas de `tests/` que quitan `it`/`expect` son de la ronda 1 (m1 retirada), no de esta.
- Hash de `git diff -- src tests`: `4cf10c681d1cc4e0c618db20fb42c308e10d84fcce8f112591d6acbf6ed8ee56` al empezar y al terminar.

## Intentos de rotura que no encontraron nada
- Batería contra H1: M1–M6 detectados (db). Ninguna mutación de clasificación pasa sin que falle una prueba de `tests/db` con rechazo real, salvo M7 (equivalente en la práctica, m1) y M8 (inalcanzable, m2).
- Rechazos reales de la base (RS003, RS004, RS005): sin `resultUnknown` y con su mensaje; nada se guarda (el reservado no cambia).
- Entradas inválidas que llegan a la base: ninguna (28/28).
- Entradas límite válidas: la base las acepta (9/9).
- Reintento con la clave de un resultado desconocido (fallo sin código): una reserva, el stock baja una vez (prueba de la ronda 2 detectada por M7b y por X4).
- Oráculo: 3 tandas en `LIMPIO`; `tests/db` se ejecutó en cada una (concurrencia y idempotencia incluidas), sin fallos ni tiempos agotados.

## No probado
- **HTTP de esta ronda**: no repetido porque `src/` es idéntico a la ronda 2 (apoyo en `T-09-ronda-2.md`).
- **Resultado desconocido por HTTP con la base real**: no provocable sin tocar la base (regla). Cubierto por `tests/db` (X4, M6, M7b) y por las pruebas de envoltorio y formulario (X5–X9).
- **Cortes de red reales**: simulados con un proxy que sustituye la respuesta del primer `reserve_stock` por un error con código `""` o `XX999`. No hay red real en el medio. La forma `code: ""` viene de la lectura de `postgrest-js`, no de una medición.
- **RS001 y RS002 con la base real**: no provocables por `reserveStockFromForm` (experimento: 28 rechazadas sin llegar a `rpc`). No se ha forzado la base con valores que la app no envía.
- **Navegador real**: no hay. El envío JS se midió por HTTP en la ronda 2.
- **Clave con surrogate suelto**: una sola ejecución del experimento; no es criterio.
- **Repetición de la mutación M7 con código `undefined`**: no añadida a la batería (m1).
- **Limpieza**: worktree quitado (`git worktree list` solo con el árbol principal, `prune` hecho); unión de `node_modules` quitada con `rmdir` antes de borrar el worktree; `node_modules/next/package.json` = 16.4.6 antes y después; nada escuchando en 3300 (sin servidor levantado en esta ronda). No leí `.env.local` ni `supabase/.temp/`, no imprimí claves ni la salida de `supabase status`.
