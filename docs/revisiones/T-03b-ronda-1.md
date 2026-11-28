# Revisión T-03b · ronda 1 · 2026-11-28
**Veredicto**: APROBADO con menores. Condición de registro: la retirada de aserciones de tipo (H1) es una decisión del orquestador, no de Testing (TST-02 en su letra; ver H1).
**Medido**: `npm run verify` → `LIMPIO` (8 ficheros, 75 pruebas; árbol principal, entrega sin commit) · Supabase local: en marcha (`supabase status` sale con 0) · Rama `chore/equipo-de-agentes`, HEAD `0dc7cce`.

Entrega revisada: migración `20261128180000_t03b_parametros_tipados.sql` (nueva, sin editar las anteriores), `tests/db/reservas.test.ts`, `reservas-esquema.test.ts`, `support/reserve.ts` (ahora `supabase.rpc`), `reservas-http.test.ts` eliminado, `database.types.ts` regenerado.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | TST-02 · criterio 2 de T-03b | m | `git diff -- tests/db/reservas.test.ts`: se retira el bloque «tipos inesperados» (producto `true/123/"no-es-uuid"/[1]/{}/null`, cantidad `true/"5"/"1e2"/[1]/{}/null`, clave `["a"]/12345/{}/true/null`). Tras la retirada, ningún caso con `null` queda en la suite (`grep null tests/db/reservas.test.ts`: sin casos). Con `supabase.rpc` tipado, los tipos erróneos ya no llegan a la función: la pérdida de los casos de tipo es consecuencia del cambio de firma, y no afecta a R1–R3 ni a la seguridad real. Pero los `null` **sí** los puede enviar la app: el ataque por supabase-js da `p_quantity: null` → `RS001`, `p_idempotency_key: null` → `RS002`, `p_product_id: null` → `RS004` (correcto, sin texto de Postgres). Hoy nada lo prueba. | (1) El orquestador registra en `docs/tareas.md` que la retirada del bloque de tipos es decisión suya. (2) Añadir `null` a los `it.each` existentes: cantidad → RS001, clave → RS002, producto → RS004. No volver a probar tipos erróneos (PostgREST los responde antes, ver límites). |
| H2 | COD-02 · COD-06 | m | `tests/db/support/fixtures.ts:25`: `createClient(...)` sin genérico `Database`, así que `client.rpc` devuelve `any` y `tests/db/support/reserve.ts` asigna `data` a `Reservation` sin comprobación. `src/lib/supabase/database.types.ts` expone `reserve_stock_checked` (args `Json`) como si fuera API, aunque ningún cliente puede ejecutarla (`42501`, ver intentos). | Tipar el cliente de pruebas con `Database` y que `reserve.ts` use el tipo generado. No cambia la API ni la seguridad. |

## Ronda anterior
Primera ronda de T-03b. Hallazgos de T-03 (rondas 1–4) fuera de alcance: SEG-05 acotado por el orquestador; el límite de PostgREST queda en «límites conocidos».

## Comprobaciones de la pérdida de aserciones (respecto a `0dc7cce`)
| Tema | Estado | Dónde |
|---|---|---|
| Concurrencia 10 sobre 5 → 5 exactas | Conservada; **3 ejecuciones seguidas en verde** (`-t "reserva atómica|idempotencia"`: 9 pasan, 18 omitidas, ×3) | `reservas.test.ts` |
| Idempotencia serie y paralelo, otra cantidad → RS005, otra tienda independiente | Conservada | `reservas.test.ts` |
| Aislamiento: producto ajeno = RS004, lectura ajena 0, escrituras denegadas | Conservada | `reservas.test.ts`, `isolation.test.ts` |
| Sin sesión → 42501; sin tienda → 42501 | Conservada (vía supabase-js con clave pública) | `reservas.test.ts` (`reserve(null…)`) |
| RS006 (borrado con reservas) | Conservada | `reservas.test.ts` |
| Entradas de su tipo: 0/−1/10001 → RS001; clave vacía/espacios/101 → RS002 | Conservada | `reservas.test.ts` |
| Privilegios: TRUNCATE/REFERENCES/TRIGGER, reservations solo lectura, auxiliares no ejecutables | Conservada y ampliada con `reserve_stock_checked` | `reservas-esquema.test.ts` |
| `security definer` + `search_path=''`; anon no ejecuta, authenticated sí | Conservada | `reservas-esquema.test.ts:67` |
| Catálogo (`create_shop`, políticas, `shop_members`) | Sin cambios | `catalogo.test.ts` |
| Firma única `reserve_stock(uuid, integer, text)` | Nueva, comprobada con `pg_get_function_identity_arguments` | `reservas-esquema.test.ts:174` |
| `reservas-http.test.ts` (RS007, PGRST202 por Content-Type, PGRSTX00, 42501 por HTTP) | Retirado, previsto en criterio 3. El 42501 sin sesión queda cubierto por supabase-js. RS007 ya no existe (criterio 1) | — |

## Mutaciones (en worktree temporal, ya eliminado; BD local restaurada a las migraciones de la entrega)
| Mutación | Resultado | Lectura |
|---|---|---|
| M1: `reserve_stock_checked` sin la condición de stock (`… >= v_quantity` quitada) | 2 fallos de 41: concurrencia y «sin stock suficiente». Esperado RS003; sale `23514` con el texto `products_reserved_within_on_hand` | La restricción de la base (DAT-05) impide el sobreventa, pero se filtra texto de Postgres. Las pruebas lo detectan. |
| M2: sin `revoke … from public, anon` en la firma nueva | 1 fallo: `reserve_stock es security definer… anon_can: true` | Detectado por la prueba de privilegios. Con anon ejecutándola, la función responde `42501` por `auth.uid()` nulo (leído, no probado en M2). |
| M3: `EXISTS` previo sin `p.shop_id = v_shop_id` | 1 fallo: producto ajeno da `23503` con texto de la FK `reservations_product_same_shop`, no `RS004` | Detectado. Muestra que el aislamiento depende de la FK compuesta y de la comprobación de tienda; ambas se prueban. |
| Rojo (pruebas nuevas contra el esquema previo a T-03b) | 26 fallos de 41 en `reservas.test.ts` + `reservas-esquema.test.ts` (`PGRST202`) | TST-01 cumplido: la prueba falla antes del cambio. |

## Ataque por supabase-js como usuario real (script temporal fuera del repo; dos usuarios, dos tiendas)
- **Sin sesión**: `reserve_stock` → `42501 permission denied for function reserve_stock` (texto de Postgres, generado antes de llegar a nuestro código). Ver límites.
- **Ajeno/inexistente/null de producto**: `RS004` en los tres casos.
- **Cantidad**: `0`, `−1`, `10001`, `null` → `RS001`. `true`, `1.5`, `{}`, `[1]` → `22P02` de PostgREST. `"5"` → aceptada como 5. `2147483648` → `22003` de PostgREST.
- **Clave**: `""`, espacios, 101 caracteres, `null` → `RS002`. `12345` → aceptada como `"12345"`. `"a\u0000b"` → `22P05` de PostgREST.
- **Parámetro de más** (`p_shop_id`) o sin `p_quantity` → `PGRST202`.
- **Escrituras directas**: insert en `reservations`, update de `products.stock_reserved` o `shop_id` propio → `42501`. Update y delete de producto ajeno → 0 filas, el producto de Bob queda intacto.
- **Lecturas ajenas**: 0 productos y 0 reservas.
- **Idempotencia**: mismo id en el reintento; misma clave con otra cantidad → `RS005`.
- **Stock**: 10 reservas paralelas sobre 1 libre → 1 aceptada y 9 `RS003`; stock final 2/2 (`stock_on_hand`/`stock_reserved`), no negativo.
- **Borrado con reservas** → `RS006`. **Función interna** `reserve_stock_checked` desde alice o anon → `42501`.
- Ningún error de dominio lleva texto de Postgres. Los que sí lo llevan son los de PostgREST y permisos (límites).

## Límites conocidos para el README (SEG-05 acotado)
1. PostgREST responde con texto de Postgres (`22P02`, `22003`, `22P05`) cuando un valor no convierte al tipo del parámetro: `1.5`, `true`, `{}`, `[1]`, uuid mal formado, enteros fuera de `integer`, NUL en texto. La validación de «entero» y de rango la hace la Server Action (T-05), que debe rechazar antes del `rpc`.
2. `PGRST202` cuando faltan o sobran claves del cuerpo (la firma no coincide).
3. `42501 permission denied for function` para una llamada sin sesión: el mensaje lo genera Postgres. T-05 debe traducirlo a «inicia sesión». No revela datos.
4. PostgREST acepta `"5"` como 5 y `12345` como clave `"12345"`: coerción de la plataforma, no un riesgo.

## Intentos de rotura que no encontraron nada
- Suplantación por tipo de cuerpo, claves duplicadas, clave de otra tienda, producto de otra tienda, sin sesión, sin tienda, escrituras directas, lecturas ajenas, función interna directa, sobreventa con 10 paralelas, reintento con otra cantidad, borrado con reservas. Todo dentro de lo esperado.
- Esquema: `search_path=''`, `security definer` solo en la función pública, `reservations` sin escritura para clientes.
- Migraciones: ninguna aplicada editada (`git status`: solo la nueva); `db reset` desde cero con las migraciones de la entrega: exit 0.
- Secretos: no se leyó ningún `.env*` ni `supabase/.temp/`. `grep` de `service_role`, `sb_secret_`, `SUPABASE_SERVICE` en `tests/`, `src/`, `supabase/migrations/`: solo comentarios que dicen que no se usa. Sin `.skip`/`.only`/`.todo`. Sin `any`, `@ts-ignore` ni `eslint-disable` nuevos.

## No probado
- TST-04: la suite completa dos veces seguidas y un fichero aislado. Solo se ejecutó la suite completa una vez (verify) y `reservas.test.ts` tres veces por el límite de GoTrue.
- Mutación sobre la firma nueva con grants a `authenticated` revocados (no hecha; M2 cubre el revoke de anon/public).
- Enteros fuera de rango de `integer` vía PostgREST: observado (`22003`), tratado como límite de plataforma.
- `service_role`: no se usa en la entrega ni se probó.
- UX: no aplica a esta tarea.
