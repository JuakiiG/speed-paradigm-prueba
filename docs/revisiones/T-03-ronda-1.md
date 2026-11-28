# Revisión T-03 · ronda 1 · 2026-11-28
**Veredicto**: RECHAZADO (2 hallazgos M: H1, H2)
**Medido**: `npm run verify` → `LIMPIO` (exit 0; 8 ficheros / 67 pruebas), al principio y al final · Supabase local: en marcha; `npx supabase db reset` desde cero exit 0 con las 3 migraciones; `vitest --project db` tres veces seguidas: 7/7 ficheros, 66/66 pruebas en las tres.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | SEG-05 (y SEG-03 en tipos) | M | Sondeo con supabase-js sobre Supabase local: `p_quantity` = `true` → `22P02 invalid input syntax for type numeric: "true"`; `[1]` y `{}` → `22P02` igual. `p_product_id` = `"no-es-uuid"` o `123` → `22P02 invalid input syntax for type uuid`. Texto de Postgres en el cliente. Develop lo sitúa «antes de la función» (PostgREST) y lo aplaza a T-05; la directriz SEG-05 no distingue capas. | Que ningún tipo incorrecto devuelva texto de Postgres en la API de `reserve_stock`. Si el orquestador acepta aplazarlo a T-05, debe registrarse como excepción escrita a SEG-05. |
| H2 | DAT-01 / DAT-02 (defensa en profundidad) | M | `information_schema.role_table_grants`: `anon` y `authenticated` tienen `TRUNCATE`, `REFERENCES` y `TRIGGER` sobre `reservations` (nueva) y `products`; también `shops` y `shop_members` (de T-02). Sondeo como superusuario en bloque revertido: `set local role authenticated; truncate public.reservations` → **permitido** (salida: «TRUNCATE PERMITIDO (revertido por el propio sondeo)»). RLS no aplica a TRUNCATE. No se ha podido probar por PostgREST (no expone TRUNCATE; es razonamiento, no prueba); sí es alcanzable con cualquier conexión SQL con ese rol. | Que ningún rol de cliente pueda vaciar ni referenciar las tablas: revocar `TRUNCATE`, `REFERENCES` y `TRIGGER` a `anon` y `authenticated`, y en `reservations` dejar solo `SELECT` a `authenticated`. Las tablas de T-02 (`products`, `shops`, `shop_members`) son hallazgo previo: decide el orquestador si entra en T-02b. |
| H3 | TST-01 | m | Mutación A (sin `for no key update` en `reserve_stock`): **33/33 en verde**. El invariante se mantiene por la actualización condicional; el comentario de la migración afirma que las reservas de un producto «corren una detrás de otra», y ninguna prueba lo observa (`tests/db/reservas.test.ts`). | Quitar el bloqueo y corregir el comentario, o hacer observable la garantía con una prueba que falle sin él. |
| H4 | SEG-03 | m | Sondeo: `p_idempotency_key` = `["a"]` → OK (se guarda la clave `["a"]`); `12345` → OK. PostgREST convierte el JSON a texto antes de la función. | Que la clave solo acepte texto (junto con H1). |
| H5 | SEG-06 (superficie) | m | `has_function_privilege('anon', …)` = `true` para `matching_reservation` y `trim_blank_edges`. Sin lectura de datos, pero son auxiliares expuestos sin necesidad. | Revocar `EXECUTE` a `public` y `anon` en las auxiliares. |
| H6 | DAT (decisión de producto) | m | `reservations_product_same_shop … on delete cascade`: borrar un producto con reservas borra su historial de reservas sin aviso; `products_delete_own_shop` lo permite al usuario. Sin prueba que lo cubra. | Decisión escrita: `restrict` o conservar el historial. |
| H7 | TST (timeout) | m | `testTimeout: 30_000` en `vitest.config.mts`. Medido con `--reporter=verbose`: la prueba más lenta de la BD tarda ~3,0 s (catálogo). El 30 s no tapa nada hoy, pero aplica a todo el proyecto `db`: un bloqueo colgado tardaría 30 s en fallar, no 5. | Valor más ajustado a la duración medida (p. ej. 10 s), o justificar por escrito por qué no. |

## Ronda anterior
Primera ronda: no hay hallazgos previos.

## Directrices revisadas (T-03, ronda 1)
- **SEG-01**: `grep` de patrones de secretos en el diff de la entrega y en `tests/`, `src/`: sin coincidencias reales (solo menciones de `service_role` en comentarios). Historial completo (`git log -p`) **no revisado** (ver No probado).
- **SEG-02**: no aplica (sin Server Actions ni Route Handlers en la entrega).
- **SEG-03**: sondeos de tipos y de cantidades: H1, H4. Cantidades 0, −1, 1.5, 10.001, NaN, Infinity, 1e400, null → RS001; decimal y texto `1e2` tratados por la función.
- **SEG-04**: sin `service_role` en `src/`; `.next/static` no contiene la clave.
- **SEG-05**: H1. Los códigos de dominio RS001–RS005 llegan sin texto de Postgres cuando la función se ejecuta.
- **SEG-06**: `reserve_stock` es `security definer` con `search_path = ''` (catálogo) y comprueba `auth.uid()` dentro; `anon` sin `EXECUTE`. Mutación G (quitar `search_path`) → 1 fallo. H5 sobre las auxiliares.
- **DAT-01**: `pg_class.relrowsecurity` = `true` en `products`, `reservations`, `shop_members`, `shops`. Sin tablas de `public` con RLS desactivado.
- **DAT-02**: con dos tiendas: Bob lee reservas de Alice → 0 filas; Alice con `upsert` sobre su reserva → `42501`; cambio de `shop_id` → 0 filas sin error; Bob inserta con producto de Alice → `42501`. Reserva de producto ajeno = `RS004` igual que inexistente. H2 es el fallo de defensa.
- **DAT-03**: 10 clientes × 1 unidad sobre 5 → 5 aceptadas (3 ejecuciones de la suite). Sondeo propio: 24 clientes, cantidades 1–5, stock 17, 3 ejecuciones: suma aceptada = 17 = `stock_reserved` en las tres; cada rechazo de cantidad q cumple `reservado + q > 17` al final. Mutación B: ver tabla.
- **DAT-04**: misma clave en serie y 5 en paralelo → una reserva. Sondeo: 8 llamadas con misma clave, 3 cantidades y 2 productos: 3 aciertos con la misma `id`, 5 × `RS005`, stock movido solo en el ganador (producto 1, cantidad 2). Mutación C (sin `ON CONFLICT`) → 1 fallo.
- **DAT-05**: restricciones presentes en el catálogo; inserción directa de cantidad 0 como superusuario en bloque revertido → `check_violation (23514)`. Restricciones de estado y unique verificadas por catálogo.
- **DAT-06**: `db reset` desde cero: `Applying migration` × 3, exit 0. Migraciones de T-02 sin cambios (`git status`: solo la migración nueva está sin seguir).
- **TST-01**: mutaciones de Develop M1–M3 y las mías (tabla). Mutación A no detectada: H3.
- **TST-02**: sin `.skip`, `.only` ni `.todo` en `tests/` (grep); `fixtures.ts` solo añade.
- **TST-03**: las pruebas de «0 resultados» tienen control positivo (p. ej. Alice ve su reserva; Bob ve 0 de la de Alice tras la suya).
- **TST-04**: la suite de BD completa se ejecutó 3 veces seguidas (+ 2 ejecuciones de sondeo). Cada ejecución de un fichero aislado: **no probado**.
- **TST-05**: sin `service_role` en `tests/`; las credenciales se leen del `globalSetup` sin imprimirse.
- **COD-01**: `npm run verify` → `LIMPIO` al principio y al final.
- **COD-02**: grep de `any`, `@ts-`, `eslint-disable`, `as` en las líneas añadidas de `tests/` y `vitest.config.mts`: sin coincidencias.
- **COD-03 / COD-04 / COD-05 / COD-06**: sin cambios en `src/` distintos de `database.types.ts` regenerado; no aplican.
- **REP-01**: `git status`: `docs/tareas.md` (orquestador, fuera de la entrega), `database.types.ts`, `fixtures.ts`, `vitest.config.mts`, migración nueva, dos pruebas nuevas. Coincide con la entrega.
- **REP-02**: `package.json` y `package-lock.json` sin cambios.
- **UX-01 / UX-02 / DEP-01 / DEP-02 / REP-03**: no aplican a T-03.

## Mutaciones y sondeos (worktree temporal, eliminado)
| Id | Qué cambia | Resultado |
|---|---|---|
| A | sin `for no key update` | 33/33 verdes → H3 |
| B | `raise … 'Stock insuficiente'` sustituido por `return` (la reserva queda) | 3 fallos (carrera 5/10, carrera 4×3, «no deja reserva») |
| C | sin `on conflict … do nothing` | 1 fallo (clave en paralelo) |
| D | búsqueda de producto sin `p.shop_id = v_shop_id` | 1 fallo (RS004 vs. producto ajeno) |
| G | sin `set search_path = ''` en `reserve_stock` | 1 fallo (catálogo) |
Mutaciones de Develop (M1 sin condición de stock, M2 unique→check, M3 grant de `stock_reserved`): no repetidas; se acepta su evidencia.

Ninguna mutación quedó en el árbol: la migración del worktree se restauró tras cada una, y la base se reinició con las migraciones del árbol antes de las pruebas finales.

## Intentos de rotura que no encontraron nada
- Concurrencia con cantidades mixtas (ver DAT-03).
- Carrera de idempotencia con datos distintos (ver DAT-04).
- Reintento con la misma clave tras `RS003` y cantidad menor: `RS003` y luego `OK`; no queda reserva huérfana.
- `anon`: `reserve_stock` → `42501`.
- Cantidad texto `"5"` aceptada como 5 y `"1e2"` como 100 (PostgREST convierte; no es fallo de negocio). Null, NaN, Infinity y 1e400 → `RS001`.

## No probado
- Historial completo de git (`git log -p`) para SEG-01; solo diff y árbol.
- TRUNCATE a través de PostgREST (no se pudo probar; H2 lo describe como alcanzable por SQL).
- Caducidad y transiciones (T-04). Invisibles en la clave (T-02b).
- Ejecución aislada de cada fichero (TST-04); solo ejecuciones completas.
- Mensajes en producción; recorrido de interfaz (no aplica).
- **Limpieza pendiente**: el worktree temporal `Z:\tmp-T-03` se desregistró de git, pero la carpeta quedó con un enlace `node_modules` apuntando a `Z:\speed-paradigm-prueba\node_modules`. El borrado de la carpeta fue bloqueado por una comprobación de seguridad y no se reintentó. Debe borrarla la persona. El `node_modules` real está intacto (verificado).
