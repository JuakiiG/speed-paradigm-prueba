# Revisión T-02 · ronda 2 · 2026-11-28
**Veredicto**: APROBADO (con menores)
**Medido**: `npm run verify` → `LIMPIO` (exit 0; vitest 6 ficheros / 34 pruebas) · Supabase local: en marcha, `npx supabase db reset` con ambas migraciones aplicadas al final · `vitest --project db` dos veces seguidas: 5/5 ficheros, 33/33 pruebas, en ambas y tras el reset final.

## Hallazgos
Ningún hallazgo B ni M. Los menores quedan anotados para una tarea posterior.

| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| R2-1 | Pruebas del esquema (regla nueva de CLAUDE.md) | m | `tests/db/catalogo.test.ts`, prueba «shop_members admite una sola fila por usuario»: ejecuta un `DO` como dueño local que **escribe** una segunda pertenencia y revierte. La regla dice «leyendo el catálogo». La prueba comprueba bien la PK (mutación H: 2 fallos), pero no lee el catálogo. | Sustituirla por una lectura de `pg_constraint` (`contype = 'p'` sobre `shop_members` con `conkey` = `user_id`), con `--read-only`. Si Develop prefiere mantener la escritura, el orquestador debe aclarar la regla antes. |
| R2-2 | H1 residual (criterio 2) | m | `create_shop` acepta nombres formados solo por U+200B (espacio de ancho cero), U+FEFF y U+180E (`ACEPTADA`). No son espacios en el sentido de Unicode `White_Space`, pero se ven vacíos. Sí se rechazan U+0009, U+000A, U+000B, U+000C, U+000D, U+0085, U+00A0, U+1680, U+2003, U+2007, U+2028, U+202F, U+205F, U+3000. | Decisión de producto: si los invisibles cuentan como vacíos, añadirlos al conjunto de recorte y a las pruebas. |
| R2-3 | TST-01 (la prueba debe distinguir lo que nombra) | m | La prueba de `with check` (`catalogo.test.ts`, `expect(JSON.stringify(row)).toContain("current_shop_id")`) es una comprobación por subcadena: una política `with check (shop_id = current_shop_id() or true)` la pasaría. Mutación con `with check (true)`: sí falla (F). | Comparar la expresión completa normalizada, o al menos exigir que no contenga `or` / `true` en el `with check`. |
| R2-4 | SEG-05 (a la capa de app) | m | Duplicado de SKU por la API: `23505 duplicate key value violates unique constraint "products_sku_unique_per_shop"` y `23514 … products_sku_normalised` llegan tal cual al cliente. En `create_shop` ya no ocurre (H3 cerrado). | La capa de app de T-03 debe traducir los errores de Postgres a mensajes de dominio. No bloquea T-02. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 · M · nombres solo de espacios | **Cerrado** (residuo: R2-2, m) | `ACEPTADA` no aparece para U+0009, U+000A, U+000D+U+000A, U+00A0, U+3000, U+2003, U+2007, U+202F, U+205F, U+1680, U+000B, U+000C, U+0085, U+2028; mutación A (`btrim`) → 2 fallos en `shops.test.ts`. Nombre interior preservado (`"Tienda 　 Norte"`). 120 caracteres tras recortar aceptados; 121 rechazados. |
| H2 · M · PK de `shop_members` sin prueba | **Cerrado** (con aviso R2-1) | `catalogo.test.ts` falla con la PK quitada (mutación H: 2 fallos, incluida la de carrera). Pasa con la PK. La prueba escribe como dueño: ver R2-1. |
| H3 · m · texto de Postgres en la carrera | **Cerrado** | 4 rondas × 5 llamadas paralelas: `oks=1 shops=1`, error único `23505:El usuario ya pertenece a una tienda`. Mutación B (sin el bloque `exception`) → falla `dos create_shop simultáneos…`. |
| H4 · m · `with check` no discriminado | **Cerrado** (con R2-3) | Catálogo: `pg_policies.with_check` de insert y update de `products` contiene `current_shop_id`. Mutación F (`with check (true)` en update) → 1 fallo. La política SELECT sigue siendo barrera real: un update que cambia `shop_id` a una tienda ajena falla también sin el `with check` (psql, ronda 1). |
| H5 · m · sin prueba de `search_path` | **Cerrado** | `pg_proc.proconfig` de `create_shop` = `search_path=""`. Mutación G (sin `set search_path`) → 1 fallo. |
| H6 · m · grant de anon sin prueba | **Cerrado** | `anon` → `42501 permission denied for function current_shop_id` y `42501 … create_shop`. `authenticated` → `current_shop_id` = null sin tienda. Mutación C (regrant a anon) → 1 fallo. Pruebas con `error.code === '42501'`, lo que distingue el motivo. |
| H7 · m · SKU con capitalización y espacios | **Cerrado** | Misma tienda: `ab-1`, `AB-1`, `é-2` vs `É-2`, `a 1` vs `A 1` → `23505` (`products_sku_unique_per_shop`). Espacios y tabuladores en los extremos → `23514` (`products_sku_normalised`). Otra tienda: `ab-1` aceptado. `Ab 12` aceptado (control). Update a duplicado de otro producto (`mq-7` sobre `Other-1`) → `23505`. Mutaciones D (sin `lower`) y E (sin check) → 1 fallo cada una. |

## Pruebas del esquema (regla nueva de CLAUDE.md)
- **Lo que cumple**: las lecturas de catálogo (`pg_proc`, `pg_policies`) van con `npx supabase db query --read-only`; no hay credenciales en `tests/db/support/catalog.ts` ni se imprimen (solo el código de salida); el SQL va a un fichero temporal que se borra; no se usa `service_role`; el comportamiento se prueba como usuario real en el resto.
- **Lo que no cumple del todo**: R2-1. La prueba de la PK escribe datos como dueño (en un bloque que revierte) en vez de leer el catálogo. Es seguro (todo se revierte, y si la PK falla se ve), pero la letra de la regla dice leer el catálogo. Recomendación: cambiarla.
- Hay que decidir si el `DO` de la PK entra en la regla o se corrige (R2-1).

## Directrices revisadas (T-02, ronda 2)
- **SEG-01**: `grep` de claves y patrones en `tests/`, `src/`, `supabase/`: solo nombres en comentarios. `git ls-files` solo versiona `.env.example`.
- **SEG-02**: no aplica (sin Server Actions ni Route Handlers).
- **SEG-03**: nombres y SKU validados en el servidor (ver H1, H7; R2-2).
- **SEG-04**: sin `service_role` en `src/` ni `tests/`.
- **SEG-05**: ver R2-4 y H3.
- **SEG-06**: `create_shop` con `security definer`, `set search_path = ''` (H5) y comprobación de `auth.uid()` dentro; `current_shop_id` solo para `authenticated` (H6).
- **DAT-01**: `pg_tables` de `public`: `products`, `shop_members`, `shops` con `rowsecurity = t` (ronda 1, sin cambios en RLS). Las políticas no han cambiado.
- **DAT-02**: `isolation.test.ts` sin cambios, 8 pruebas en verde con control positivo.
- **DAT-05**: restricciones de `products` (stock, precio, reservado≤físico, nombre, SKU, normalización, unicidad por tienda sin distinguir mayúsculas) en `pg_constraint`/`pg_indexes`; PK de `shop_members` verificada (H2).
- **DAT-06**: migración nueva `20261128130000_t02_ronda2.sql`; la de ronda 1 sin editar (`cmp` con la copia de ronda 1 idéntica en ambas ejecuciones). `db reset` desde cero con ambas: exit 0.
- **TST-01**: mutaciones A–H, cada una con su fallo (ver tabla). La de la PK y la de `with check` tienen sus notas (R2-1, R2-3).
- **TST-02**: sin `.skip`, `.only`, `.todo` en `tests/`.
- **TST-03**: los «0 filas» nuevos (por ejemplo `sin sesión no puede llamar a current_shop_id`) tienen control positivo del usuario con tienda.
- **TST-04**: dos ejecuciones completas seguidas: 33/33 ambas. `shops.test.ts` aislado: 4/4 en la ronda 1.
- **TST-05**: `catalogo.test.ts` no usa `service_role`; las credenciales son las del CLI local, no aparecen en el código.
- **COD-01**: `LIMPIO` (34 pruebas, 6 ficheros).
- **COD-02**: `grep` de `any`, `@ts-`, `eslint-disable`, `as` en `tests/` y `src/lib/` nuevos: sin coincidencias (solo `as fixed` y `as c` en SQL). `database.types.ts` regenerado.
- **COD-04**: imports de Supabase solo en `src/lib/supabase/` y `tests/db/`.
- **COD-05 / COD-06**: `catch` de `catalog.ts` devuelven código de salida; no hay `console.log`.
- **REP-01**: fuera de la entrega: `CLAUDE.md` y `docs/tareas.md` (orquestador). Ficheros de T-02 según la entrega.
- **REP-02**: `package.json` y `package-lock.json` sin cambios.
- **UX-01 / UX-02 / COD-03 / DAT-03 / DAT-04**: no aplican a T-02.

## Mutaciones (worktrees temporales, eliminados)
| Id | Mutación | Resultado |
|---|---|---|
| A | `btrim` en vez de la regex en `create_shop` | 2 fallos (`shops.test.ts`) |
| B | sin el bloque `exception when unique_violation` | 1 fallo (carrera) |
| C | `grant ... to anon` en `current_shop_id` | 1 fallo (`sin sesión no puede llamar a current_shop_id…`) |
| D | índice `(shop_id, sku)` sin `lower` | 1 fallo (capitalización) |
| E | sin `products_sku_normalised` | 1 fallo (espacios en los extremos) |
| F | `with check (true)` en `products_update_own_shop` | 1 fallo (catálogo) |
| G | sin `set search_path = ''` en `create_shop` | 1 fallo (catálogo) |
| H | PK de `shop_members.user_id` quitada | 2 fallos (catálogo y carrera) |

Todas se restauraron y la base quedó con las migraciones del árbol (`cmp` idéntico) y `db reset` de exit 0.

## Intentos de rotura que no encontraron nada
- **Nombres**: 19 caracteres de espacio y control probados por separado; rechazados los que son espacio, aceptados solo los invisibles (R2-2).
- **Carrera**: 4 rondas, 5 llamadas paralelas del mismo usuario: siempre una tienda y el mensaje de dominio.
- **Anon**: `current_shop_id` y `create_shop` → `42501`.
- **SKU**: mayúsculas y acentos (`É`/`é`) detectados; tabulador, NBSP, ideográfico y salto de línea en los extremos rechazados; update a duplicado de otro producto rechazado.
- **Aislamiento** tras los cambios: usuario sin tienda ve 0 productos; el usuario de la otra tienda ve solo los suyos.

## No probado
- Recorrido con teclado y navegador: no aplica.
- Mensajes exactos en producción: solo Supabase local.
- Concurrencia de update de productos: fuera de T-02 (T-03).
- Tiendas con más de dos usuarios: no probado.
