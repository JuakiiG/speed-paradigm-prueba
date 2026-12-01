# Revisión T-02 · ronda 1 · 2026-11-28
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (exit 0, vitest 5 ficheros / 25 pruebas) en el árbol actual · Supabase local: en marcha (y `npx supabase db reset` ejecutado al final: migraciones del árbol aplicadas)

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | Criterio 2 de T-02 (nombres vacíos/espacios); SEG-03 | M | `create_shop` acepta nombres formados solo por espacios en blanco que no son el espacio ASCII: `"\t"`, `"\n"`, `"\r\n"`, `"\u00a0"`, `"\u3000"`, `" \t "` → `ACEPTADA` (script de prueba con usuario nuevo por nombre). La migración usa `btrim(shop_name)` (`supabase/migrations/20261128120000_tiendas_y_productos.sql`, en `create_shop`), que solo quita espacios ASCII. `""`, `" "` y `null` sí se rechazan. | Que un nombre formado solo por cualquier espacio en blanco se rechace igual que `""`, con pruebas en `tests/db/shops.test.ts` para `"\t"`, `"\n"` y `"\u3000"` (sin restos en `shop_members`). |
| H2 | DAT-05 (restricción en la base) y criterio 1 (`user_id` único); TST-01 | M | La regla «una tienda por usuario» solo la protegen el `exists` de la función y la PK de `shop_members`, pero ninguna prueba toca la PK. Mutación en worktree: `user_id uuid primary key` → `user_id uuid not null` (sin PK): `Tests 24 passed (24)`. Medido también en psql: con la PK, una segunda pertenencia directa da `duplicate key value violates unique constraint "shop_members_pkey"`; sin PK no habría barrera. | Una prueba en `tests/db/` que falle si la base admite una segunda fila en `shop_members` para el mismo `user_id`. Como las pruebas no usan `service_role` (TST-05), Develop decide el medio (p. ej. una función de prueba o una vía de conexión que no sea `service_role`), y lo escribe en la entrega. |
| H3 | SEG-05 (menor aquí: no hay capa de app aún) | m | Dos `create_shop` simultáneos del mismo usuario: 1 ok, y los perdedores reciben el texto de Postgres: `23505:duplicate key value violates unique constraint "shop_members_pkey"` (3 rondas de 5 llamadas paralelas, `D11`). El resultado es correcto (1 tienda, 1 pertenencia), pero el texto interno llega al cliente. | Que `create_shop` capture el `unique_violation` de la carrera y devuelva el mensaje de dominio (`El usuario ya pertenece a una tienda`), igual que el caso secuencial. La capa de app de T-03 debe también mapear errores de Postgres. |
| H4 | TST-01 (la prueba debe discriminar la protección que el criterio 3 nombra) | m | Mutación `with check (true)` en `products_update_own_shop`: `Tests 24 passed (24)`. Comprobado en psql como `authenticated`: un `update ... set shop_id = <otra tienda>` falla igualmente con `new row violates row-level security policy`, porque la política SELECT evalúa la fila nueva. Protección real, pero la que lo bloquea hoy no es el `with check` que nombra el criterio 3 y ninguna prueba lo distingue. | Que la prueba de «cambio de shop_id bloqueado» falle si se quita el `with check` (o documentar que la barrera es la política SELECT y probar que falla si esa también se quita). |
| H5 | SEG-06 (`set search_path = ''`); TST-01 | m | Mutación: se quita `set search_path = ''` de `create_shop` → `Tests 24 passed (24)`. La directriz se cumple por lectura de la migración, pero no hay prueba que lo vigile. | Una comprobación de `pg_proc.proconfig` para `create_shop` en `tests/db/`, o una prueba que falle sin `search_path` fijado. |
| H6 | Criterio 2 («sin sesión → error»); TST-01 | m | Mutación: se quita `revoke execute ... from public, anon` → `Tests 24 passed (24)`. La prueba «sin sesión falla» pasa porque la función rechaza con `auth.uid()` nulo, no porque anon no tenga permiso. Medido: `anon` ejecuta `create_shop` → `permission denied for function create_shop` (42501) con la revocación, y `anon` **sí** puede ejecutar `current_shop_id()` (devuelve null, sin fuga; `has_function_privilege` = t). | Que la prueba distinga el motivo (p. ej. `error.code` `42501` para anon en `create_shop`), y valorar `revoke` de `current_shop_id` para anon. |
| H7 | Criterio 5 (SKU repetido en la misma tienda) | m | `dup-1`, `DUP-1` y `dup-1 ` se aceptan en la misma tienda (`F13`). Solo se rechaza el SKU idéntico. | Decisión de producto antes de T-03: si el SKU se compara sin distinguir mayúsculas ni espacios finales, añadir la normalización y la prueba. Si no, anotarlo en `docs/ideas.md`. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| (primera ronda) | — | — |

## Directrices revisadas (T-02)
- **SEG-01**: sin secretos. `grep` de `sb_secret_`, `service_role`, `SUPABASE_SERVICE`, `password =`, `postgres://…:…@`, `eyJ` en `src/`, `tests/`, `supabase/`, `scripts/`, `docs/`: solo nombres en comentarios y documentación. `git log -p --all`: las 12 coincidencias son nombres o comentarios de `.env.example` y de los informes, sin valores. `git ls-files` solo versiona `.env.example`.
- **SEG-02**: no aplica (no hay Server Actions ni Route Handlers en T-02).
- **SEG-03**: `create_shop` valida nombre (H1). Productos: limites probados (`E12`): texto, nulos, vacíos, longitudes, enteros fuera de rango, `shop_id` nulo y columnas extra rechazados; enteros máximos aceptados. Negativos, decimales y reservado>físico rechazados en `products-constraints.test.ts`.
- **SEG-04**: `grep` en `src/` sin `service_role`; `.next/static` sin coincidencias.
- **SEG-05**: ver H3. Las pruebas de la base no imprimen credenciales.
- **SEG-06**: `create_shop` es `security definer` con `set search_path = ''` (migración) y comprueba `auth.uid()` dentro. Llamada desde usuario de otra tienda: no puede tener dos tiendas (`B8`). Ver H5 y H6.
- **DAT-01**: `pg_tables` de `public`: `products`, `shop_members`, `shops` con `rowsecurity = t`. Políticas por operación en `pg_policies` (12 filas: select/insert/update/delete).
- **DAT-02**: ver «Intentos de rotura». Las pruebas de `isolation.test.ts` (8) tienen su control positivo.
- **DAT-05**: restricciones de `products` presentes en `pg_constraint` (check de stock, precio, reservado≤físico, nombre, SKU, unique por tienda). Falta la PK de `shop_members` (H2).
- **DAT-06**: la migración es nueva (sin editar ninguna aplicada). `npx supabase db reset` desde cero: exit 0 (dos veces, en árbol principal y en worktree).
- **TST-01**: se revisó la salida roja de la entrega (no repetida: la migración no existía). Mutaciones: ver tabla de abajo.
- **TST-02**: sin `.skip`, `.only` ni `.todo` en `tests/`. `tests/unit/smoke.test.ts` y `tests/db/smoke.test.ts` sin cambios.
- **TST-03**: los «0 filas» de `isolation.test.ts` tienen control del dueño. `shops.test.ts` «segundo intento» no tiene control de 0 filas, pero comprueba `shops` con 1 fila.
- **TST-04**: `npx vitest run --project db` dos veces seguidas: `Tests 24 passed (24)` ambas; `tests/db/shops.test.ts` aislado: 4/4.
- **TST-05**: sin `service_role` en `tests/` ni en `vitest.config.mts`; `global-setup.ts` lee `npx supabase status -o json` sin imprimir.
- **COD-01**: `LIMPIO` (ver arriba).
- **COD-02**: sin `any`, `@ts-ignore`, `eslint-disable`. El único `as const` está en `database.types.ts` (generado). `npx supabase gen types typescript --local` regenerado: 217 líneas, idéntico a `src/lib/supabase/database.types.ts`.
- **COD-04**: imports de Supabase solo en `src/lib/supabase/` y `tests/db/`.
- **COD-05 / COD-06**: no hay `catch` ni `console.log` en los ficheros nuevos.
- **REP-01**: `git status`: `docs/tareas.md` (orquestador) y ficheros de T-02; sin cambios fuera de alcance.
- **REP-02**: `package.json` sin cambios.
- **UX-01 / UX-02 / COD-03 / DAT-03 / DAT-04**: no aplican a T-02.

## Mutaciones (worktree temporal `Z:\tmp-T-02`, eliminado al acabar)
| Mutación | Resultado | Prueba que falla |
|---|---|---|
| M1: `with check (true)` en `products_update_own_shop` | 24/24 pasan | ninguna (H4) |
| M2: `with check (true)` en `products_insert_own_shop` | 1 falla | `no inserta productos en la tienda de otro usuario` |
| M3: `enable row level security` quitado de `products` | 5 fallan | las de `isolation.test.ts` de productos, incluido el control positivo |
| M4: se quita el `revoke ... from anon` de `create_shop` | 24/24 pasan | ninguna (H6) |
| M5: PK de `shop_members.user_id` quitada | 24/24 pasan | ninguna (H2) |
| M6: se quita `set search_path = ''` de `create_shop` | 24/24 pasan | ninguna (H5) |

La migración se restauró y se reaplicó en el worktree; el worktree se eliminó (`git worktree remove --force`, `git worktree list` solo muestra el principal).

## Intentos de rotura que no encontraron nada
- **Usuario B contra productos de A**: `select` sin filtro, `eq`/`in`/`or` por id o shop_id de A, embebido `shops→products` y `products→shops`: todo 0 filas (B1, B2).
- **update/delete de A**: por id, masivo (`neq`) y por `shop_id` de A: 0 filas, sin error; A sigue intacto (B3, B4).
- **upsert hacia A**: con `onConflict shop_id,sku` sobre el SKU de A y con `id` de A (con `shop_id` de B o de A): todo `42501` (B5). Control: upsert propio en B sí aplica.
- **Mover producto propio a A o a `shop_id` null**: `42501` (B6).
- **Membresía propia**: update a la tienda de A, delete y upsert: 0 filas o `42501` (B7).
- **Tienda de A**: update, delete y upsert por B: 0 filas o `42501` (B7). Control: update de la tienda propia de B: 0 filas (denegado como se espera).
- **create_shop**: segundo intento de B → `23505 El usuario ya pertenece a una tienda`; parámetro extra, sin parámetro, array → error (B8). `current_shop_id()` de B devuelve su tienda.
- **Anon**: `create_shop` → `permission denied for function create_shop` (42501); insert y update en `products` → RLS o 0 filas (A9).
- **Dos create_shop simultáneos (5 paralelos, 3 rondas, usuario nuevo cada vez)**: siempre 1 tienda y 1 pertenencia (D11). Ver H3.
- **Auth nulo dentro de create_shop** (rol `authenticated` con claims vacíos, en psql): `Hace falta iniciar sesión para crear una tienda` (28000). Rama probada, que Develop tenía como no probada.
- **Segunda pertenencia directa (superusuario, en transacción revertida)**: rechazada por `shop_members_pkey` (solo la PK; ver H2).
- **Nombres**: `""`, `" "`, `null`, 121 caracteres, `"Tienda\u0000x"` rechazados; 120 y 125 con espacios delante (recortados a 120) aceptados; `"Ñandú ✓"` aceptado (H1 para los espacios Unicode).
- **Restricciones de productos**: enteros fuera de rango, texto en enteros, SKU de 65 caracteres, nombre vacío o de 201, SKU vacío, `stock_reserved` > físico y bajar el físico por debajo del reservado (update): rechazados. Enteros máximos (2147483647) aceptados.

## No probado
- Navegador y recorrido con teclado: no aplica a T-02 (sin interfaz).
- Mensaje exacto de error de `create_shop` en producción: no probado, solo en Supabase local.
- Concurrencia de `update` de productos (reservas simultáneas): fuera de T-02 (T-03).
- Tiendas con más de dos usuarios: no probado (la tarea pide dos).
