# Revisión T-06 · ronda 1 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (al inicio y al final; `Test Files 32 passed (32)`, `Tests 307 passed (307)`) · Supabase local: en marcha (las pruebas de `tests/db/` pasan) · HTTP contra `next dev` en el puerto 4100, ya parado.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | UX-02 (y criterios 2 y 3 de T-06) | M | Medido por HTTP con `next dev`, usuario de prueba con tienda, formularios enviados como lo hace el navegador (campos ocultos `$ACTION_*` de cada formulario). Los envíos que terminan en error responden **500**: alta con SKU repetido (500, aunque el cuerpo lleva «Ya existe un producto con ese SKU»), alta con precio `-1` (500), ajuste por el usuario B con el formulario del usuario A (500), inicio de sesión con contraseña incorrecta (500, con «Correo o contraseña incorrectos» en el cuerpo). Registro del servidor: `⨯ Error [InvariantError]: Invariant: Received an underlying cookies object that does not match either cookies or mutableCookies` en `src/lib/supabase/server.ts:14` (`await cookies()`), llamado desde `src/app/(panel)/layout.tsx:14` al re-renderizar tras la Server Action; 12 líneas `⨯` en la medición (`dev-4100.log`). Añadir la cabecera `Origin` de navegador no cambia el resultado. Los envíos correctos (alta, ajuste, redirección 303 a `/productos`) sí funcionan. | Que un envío que termina en error de validación o de dominio (SKU repetido, precio negativo, intento sobre un producto ajeno, contraseña incorrecta) devuelva el mensaje en el formulario sin excepción del servidor, y que el mismo recorrido se vuelva a medir con `next dev` sin ninguna línea `⨯` en el registro. Develop debe localizar la causa en el render posterior a la acción; el texto del error no se toma como causa. |
| H2 | TST-01 | M | La entrega de Develop reconoce: «`formatPriceInput` se implementó antes de su prueba (tests/unit/product-format.test.ts); esa prueba no se vio en rojo». Leído: `tests/unit/product-format.test.ts` existe (14 líneas) y no hay salida roja para ella. | Que `formatPriceInput` tenga su prueba vista fallar antes de implementarla (con la implementación retirada o con un stub que devuelva un valor erróneo), con la salida roja en la entrega. Mientras tanto, esa función no cumple TST-01. |

## Ronda anterior
Primera ronda: no hay hallazgos previos que cerrar. Se comprueba además el cierre de H5 de T-05 (`loading.tsx` del login): retirado con su prueba (`tests/unit/loading.test.tsx` eliminado, `tests/unit/login-sin-carga.test.ts` nueva), `GET /login` sin sesión → 200 sin «Cargando…» y `GET /productos` sin sesión → 307 a `/login` (medido). Cerrado.

## Intentos de rotura que no encontraron nada
- **Mutaciones (TST-01), cada una restaurada desde su copia y comprobada con `cmp`:**
  - M1 (SEG-02): se quita la comprobación de sesión de `listProducts` (`src/lib/data/products.ts`). `tests/db/productos.test.ts` → `1 failed | 7 passed (8)`; cae «without a session: nothing is read and nothing is written».
  - M2 (criterios 1 y 4): `isLowStock` pasa de `<=` a `<` (`src/lib/domain/stock.ts`). `tests/unit/stock.test.ts` y `tests/unit/envoltorios-productos.test.ts` → `2 failed | 20 passed (22)`.
  - M3 (criterio 3): se quita la traducción de 23514 en contexto producto (`src/lib/domain/data-errors.ts`). `tests/unit/data-errors-producto.test.ts` y `tests/db/productos.test.ts` → `2 failed | 8 passed (10)`.
- **DAT-01**: `select count(*) ... rowsecurity = false` sobre `pg_tables` de `public` → **0**.
- **DAT-03/DAT-04**: no aplican a T-06 (no tocan reservas); no se miden aquí.
- **TST-02**: sin `.skip`, `.only` ni `.todo` en `tests/`; `git diff tests/unit/envoltorios-acceso.test.ts` solo añade líneas, sin ninguna `-`.
- **REP-02 / DAT-06**: `package.json` sin cambios; `supabase/migrations/` sin cambios.
- **SEG-01 (árbol de trabajo y ficheros nuevos)**: búsqueda de `sb_secret_`, `sb_publishable_`, JWT, URLs con credenciales y `password = "..."`: 0 valores. Las tres coincidencias de `docs/tareas.md` son la palabra del prefijo en texto. El historial no se ha vuelto a escanear en esta ronda (no hay commits nuevos desde T-05).
- **SEG-04 / TST-05**: `service_role` aparece solo en comentarios de `tests/db/` que dicen que no se usa; ninguna lectura de la clave.
- **SEG-03 (validación)**: las pruebas de dominio cubren precio `-1`, `-0,50`, `12,345`, `1e3`, `NaN`, `Infinity`, `10000000`, vacío y espacios; cantidades `1.5`, `1,0`, `1000000`, `0x1F`; nombre 201 caracteres; SKU 65. Cumple.
- **Alta y ajuste por la entrada real (HTTP, formularios reales)**, usuario A con tienda propia: alta válida → 303 a `/productos`; listado con `12,50 €`, físico 10, reservado 0, disponible 10 y sin aviso; ajuste a `13` / físico `3` / umbral `5` → 303; listado con `13,00 €`, físico 3, disponible 3 y la etiqueta «Stock bajo» en texto; panel `/` con el producto en «Stock bajo» y sin «Todo en orden». Re-envío del ajuste sin cambios → aceptado.
- **Aislamiento (DAT-02) por la entrada**: usuario B (otra tienda) → `GET /productos/<id de A>` → 404; su listado no contiene el producto de A; el producto de A queda intacto tras el intento de B con el formulario de A (la respuesta fue 500, ver H1, pero no hubo escritura).
- **Sin sesión**: `GET /productos` → 307 a `/login`; `GET /` → 307 a `/login` (medido en las rondas anteriores y repetido).
- **Observaciones (no son hallazgos)**:
  - `src/lib/domain/product-input.ts:11`: el precio acepta punto como separador decimal (`12.50` = 12,50 €) y rechaza `1.000` como separador de miles. Es coherente con las pruebas, pero un usuario español puede escribir `1.000` pensando en mil euros; el mensaje de error lo cubre. Revisar en la siguiente tarea de interfaz.
  - `src/lib/data/products.ts:97`: un 23514 en el `insert` también se traduce como «No puedes bajar el stock físico…». Hoy no puede ocurrir (reservado = 0 al crear), pero la traducción es más amplia de lo que dice su comentario.
  - Las pruebas de las páginas nuevas (`productos/*.tsx`) fallaron por «no existe el módulo», no por una aserción; es aceptable porque el módulo no existía, pero no prueba el comportamiento.
  - Las cabeceras «Reservas» y «Pedidos» llevan a rutas que aún no existen (404 hasta T-07), como dice la entrega.
- **Criterio 6 (dominio puro)**: la entrada no textual (número, array, objeto) cae en `readText` y se trata como vacía; no hay prueba explícita de ese caso en `tests/unit/product-input.test.ts`. Menor, no se abre hallazgo.

## No probado
- **Navegador**: no hay ningún navegador conectado a la extensión (`list_connected_browsers` → lista vacía). No se ha abierto ninguna pestaña. Quedan sin probar: el formulario tal como lo ve y lo usa una persona (teclado, foco visible, modo oscuro, estado «Guardando…»), el indicador «Cargando…» al navegar entre secciones (criterio 9) y si el recorrido completo muestra el overlay de Next.
- **Envíos desde el formulario real con navegador**: el alta y el ajuste se han medido enviando los formularios por HTTP con sus campos ocultos; no es un clic real.
- **Ajuste con físico por debajo del reservado por la entrada**: solo cubierto por `tests/db/productos.test.ts`; no se ha reproducido por HTTP (requiere una reserva creada por la entrada de T-07).
- **Modo producción** (`next build` + `next start`): no levantado. El build sí está dentro de `npm run verify`. El error H1 no se sabe si ocurre en producción.
- **Visibilidad del error para la persona**: el cuerpo de las respuestas 500 contiene el mensaje de dominio, pero no se ha visto en pantalla qué ve la persona al producirse H1.
- **Historial de git** (SEG-01): no re-escaneado en esta ronda.
