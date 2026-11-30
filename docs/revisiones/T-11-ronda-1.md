# Revisión T-11 · ronda 1 · 2026-11-30
**Veredicto**: APROBADO (sin hallazgos B ni M; un menor)
**Medido**: `npm run verify` → `LIMPIO` en las tres tandas · Supabase local: en marcha (`npx supabase status` rc 0) · HTTP: `next start -p 3300 -H 127.0.0.1` sobre el árbol entregado (HEAD `a1d476d` + entrega sin confirmar)

Tandas de `npm run verify` (hora al inicio y al final; últimas líneas no vacías):
- Tanda 1: 21:20:07 → 21:21:44. `LIMPIO`. `Test Files  50 passed (50)`, `Tests  451 passed (451)`.
- Tanda 2: 21:21:44 → 21:23:22. `LIMPIO`. `Test Files  50 passed (50)`, `Tests  451 passed (451)`.
- Tanda 3: 21:23:22 → 21:24:59. `LIMPIO`. `Test Files  50 passed (50)`, `Tests  451 passed (451)`.

Línea base: `git status` = 6 ficheros modificados (`docs/tareas.md`, `pedidos/page.tsx`, `pending-reservations.tsx`, `decision-refusal.ts`, 2 de tests) y 4 nuevos (`order-list.tsx`, `unit-format.ts`, 2 tests), como en la entrega. `git diff` de `package.json`, `package-lock.json` y `supabase/` vacío. `docs/tareas.md` solo añade (32 inserciones, 0 borrados; la sección T-10 no cambia).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| m1 | Criterio 3 de T-11 («no cambia nada más») y la comprobación pedida: «el HTML de /pedidos no cambia salvo 1 ud» | m | El texto visible de los pedidos de 2 uds no cambia, pero el marcado sí. Emulación del JSX con el React instalado (`t11-testing-r1\emula-marcado.mjs`, no es el build de HEAD): `cantidad 2 · antes: <span> <!-- -->· <!-- -->2<!-- --> uds · confirmado el …` · `despues: <span> <!-- -->· <!-- -->2 uds<!-- --> · confirmado el …` · `texto visible igual: true; marcado igual: false`. En el HTML medido con el build nuevo: `<!-- -->· <!-- -->1 ud<!-- --> · confirmado el` (`t11-testing-r1\t11-run1\pedidos-A1.html`). | Decidir si vale: (a) aceptar el cambio de marcado (el usuario no lo ve) y reformular el criterio como «texto visible», o (b) dejar la cantidad como un único nodo de texto en HEAD (`{\`${…} uds\`}`) para que el marcado de 2 uds quede igual. No bloquea. |

## Ronda anterior
Primera ronda: no hay informe previo.

## Mutaciones (TST-01)
Sobre el árbol entregado, con respaldo en `t11-testing-r1\respaldo\` y restauración comprobada con `cmp` y con el hash de `git diff` (`t11-testing-r1\linea-base.txt` = `linea-fin.txt`, idéntico). Pruebas: las cuatro unitarias de T-11.

| Id | Mutación | Resultado |
|---|---|---|
| M1 | `formatUnits` devuelve siempre «uds» | detectada: `Tests  4 failed | 14 passed (18)` (`unit-format` 1, `decision-refusal` 1 nueva, `pending-reservations` 1, `pedidos-lista` 1) |
| M2 | La lista de pendientes vuelve a escribir `{row.quantity} uds` a mano | detectada: `Tests  1 failed | 17 passed (18)` («writes the quantity 1 of the row») |
| M3 | El aviso vuelve a escribir `(${quantity} uds)` a mano | detectada: `Tests  1 failed | 17 passed (18)` («writes the singular for a reservation of one unit») |
| M4 | La lista de pedidos cambia su salida al extraerla (se quita « · » antes de «confirmado el») | detectada: `Tests  2 failed | 16 passed (18)` (cantidad 1 y 2) |
| M5 | `formatUnits` escribe siempre «ud» (singular para todo) | detectada: `Tests  6 failed` (2, 10, aviso de 2 y «expirada», lista de pedidos y de pendientes con 2) |

## Comprobaciones HTTP (build entregado, `next start -p 3300`)
- **Regresión T-10**: `t11-testing-r1\medicion-t10.mjs` (el de T-10, sin cambios) → `TOTAL 24 comprobaciones, 0 fallos` (S0, S1.0–S1.8, S2.1–S2.3, S3.1–S3.5, S4.1–S4.5, S5.1).
- **T-11** (`t11-testing-r1\medicion-t11.mjs`, `TOTAL 13 comprobaciones, 0 fallos`):
  - N1.1 nativo: `…Producto T11-A1 · 1 ud · caduca el`: true; N1.2 sin «1 uds» en pendientes: true.
  - N2.1 nativo, cantidad 2: `…Producto T11-A2 · 2 uds · caduca el`: true.
  - N3.1 nativo, rechazo de una reserva de 1 ud (A2 confirma, A1 con pantalla vieja cancela): `No se pudo cancelar la reserva de Producto T11-A1 (1 ud): ya no está pendiente.` presente: true; N3.2 sin «1 uds»: true.
  - N4.1 JS, rechazo de 1 ud: `No se pudo confirmar la reserva de Producto T11-A1 (1 ud): ya no está pendiente.` en la respuesta JS: true.
  - N5.1 JS, reservar 1 ud: lista `…Producto T11-A1 · 1 ud · caduca el`: true.
  - N6.1/N6.2 nativo, confirmar 1 ud: lista de pedidos `…Producto T11-A1 · 1 ud · confirmado el`: true; sin «1 uds»: true.
  - N7.1 JS, confirmar 2 uds: lista de pedidos `…Producto T11-A2 · 2 uds · confirmado el`: true.
  - N9.1 `GET /pedidos` sin cookie → `307 /login`; N9.2 sesión sin tienda → `307 /`: el acceso se decide antes de leer.
  - N8.1 captura de `/pedidos` de alice guardada (`t11-run1\pedidos-A1.html`).
- **Extracción de `OrderList`** (`pedidos/page.tsx` y `pedidos/order-list.tsx`): el orden es el de antes: `resolvePanelAccess` (línea 10) y sus redirecciones (líneas 11–17) van antes de `listConfirmedReservations` (línea 24, dentro del JSX). Lo medido es la salida (N6/N7/N9). Ver m1 para el marcado.
- Servidor parado por PID (`taskkill /PID 35180 /T /F`, el hijo de 29144 que lo lanzó); `http://127.0.0.1:3300/login` → `000` y sin `LISTENING` en 3300.

## Otras directrices comprobadas
- **TST-02**: `git diff -- tests` solo tiene líneas añadidas; ningún `.skip`, `.only` ni `.todo` nuevo.
- **COD-02**: el diff no tiene `any`, `@ts-ignore`, `eslint-disable` ni `console.`. Los `as const` de las pruebas nuevas son literales, no callan al compilador.
- **DAT / SEG / COD-04**: no cambian consultas, migraciones ni validaciones; `order-list.tsx` solo importa tipos de `lib/data/reservations` (borrados al compilar). Sin secretos en el diff (`grep` de `sb_secret_`, `service_role`, `SUPABASE_SERVICE`, `password`, `postgres://`: sin resultados).
- **REP-02**: sin cambios en dependencias.
- **REP-01**: el diff está dentro del alcance; extraer `OrderList` a su fichero es necesario para probarla (Develop lo justifica y el HTML no cambia en texto).
- **UX-02**: sin cambios de estados de carga o error.
- Línea de fin de línea: `pending-reservations.tsx` tiene CRLF en el árbol y `i/lf` en el índice (`attr/text=auto`); git avisa, no cambia el diff. Sin gravedad.

## Intentos de rotura que no encontraron nada
- Mutaciones M1–M5: todas detectadas por las pruebas unitarias de T-11.
- Campos fabricados en el formulario JS (`quantity: 99`, `message`): la respuesta no los muestra (S2.2, T-10).
- Cantidad 1 por ambos caminos (nativo y JS) en pendientes, aviso y pedidos: `1 ud` siempre; ningún «1 uds» en las páginas medidas (N1.2, N3.2, N6.2).
- Usuario sin tienda que pide `/pedidos`: redirige a `/` sin leer pedidos (N9.2).
- Tres `verify` seguidos sin cambios de código: 451/451 en cada tanda (incluidas las pruebas `tests/db/`; `tests/db/avisos-reservas.test.ts` sigue con «2 uds»).

## No probado
- **Comparación byte a byte del `/pedidos` contra HEAD**: no se pudo construir HEAD en una copia del scratchpad porque el enlace de `node_modules` (unión) fue denegado por el clasificador de permisos; no se reintentó por otra vía. Por eso m1 se apoya en una emulación del renderizado de React, no en el HTML del build anterior.
- **Mutación del orden acceso/lectura** en `pedidos/page.tsx` (mover `listConfirmedReservations` antes de `resolvePanelAccess`): no ejecutada; ninguna prueba la detecta. Se comprueba por lectura y por N9.
- **Recorrido en Chrome y teclado**: no hay navegador en este informe (lo hace el orquestador, como se pidió).
- **Pruebas `tests/db/` fuera de `verify`**: no se repitieron aisladas; las tres tandas de `verify` las incluyen.

## Ficheros de trabajo (fuera del repositorio)
`C:\Users\Unknown\AppData\Local\Temp\claude\f212ba5423ab3a29\841539a0-9a0a-466e-b889-95b56b9d0bac\scratchpad\t11-testing-r1\` (medidas, mutaciones, respaldo, `head\` sin `node_modules`).
