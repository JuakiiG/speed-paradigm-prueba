# Tareas

> Las define el orquestador (`CLAUDE.md`). Una tarea está hecha cuando cumple la «Definición de hecho» y tiene
> informe APROBADO en `docs/revisiones/`.

| Id | Tarea | Requisitos | Estado | Informe final |
|---|---|---|---|---|
| T-00 | Preparación: oráculo, Vitest y Supabase local | base de R1–R3, R5 | **aprobada** (ronda 2); criterio 1 en Linux pendiente (H4) → T-01 | [ronda 1 · RECHAZADO](revisiones/T-00-ronda-1.md) · [ronda 2 · APROBADO](revisiones/T-00-ronda-2.md) |
| T-01 | CI en GitHub Actions (Ubuntu): `npm run verify` con Supabase local en cada push; cierra H4 de T-00 | R5 | pendiente (necesita el repositorio en GitHub) | — |
| T-02 | Tiendas y productos con RLS: cada usuario, solo su tienda | R3 | **aprobada** (ronda 2), con 4 menores → T-02b y T-03 | [ronda 1 · RECHAZADO](revisiones/T-02-ronda-1.md) · [ronda 2 · APROBADO](revisiones/T-02-ronda-2.md) |
| T-02b | Endurecer pruebas del esquema: la PK de `shop_members` por lectura de `pg_constraint` (R2-1); el `with check` comparado por expresión completa (R2-3); rechazar nombres de tienda de caracteres invisibles U+200B, U+FEFF y U+180E (R2-2, decisión del orquestador) | R3 | pendiente | — |
| T-03 | Reserva atómica e idempotente (función SQL). Incluye traducir a mensajes de dominio los errores de la base que lleguen al cliente, también los de SKU duplicado (R2-4) | R1, R2 | pendiente | — |
| T-04 | Confirmar (pedido), cancelar y caducar reservas | R1 | pendiente | — |

---

## T-00 · Preparación: oráculo, Vitest y Supabase local

**Objetivo**: que cualquier tarea posterior pueda escribir una prueba, verla fallar y comprobar el proyecto entero
con una sola orden que dice `LIMPIO` o `NO LIMPIO`.

**Criterios de aceptación** (cada uno con su comprobación):

1. **Oráculo.** `npm run verify` ejecuta, en este orden y parando en el primer fallo: `tsc --noEmit`, `eslint`,
   `vitest run` (proyectos `unit` y `db`) y `next build`. Su última línea es exactamente `LIMPIO` (código de salida 0)
   o `NO LIMPIO` (código distinto de 0), y dice qué paso falló. Funciona en Windows y en Linux (script de Node, no de
   shell). → *Se comprueba ejecutándolo en verde y rompiendo a propósito un tipo en un worktree: `NO LIMPIO`.*
2. **Vitest con dos proyectos.** `unit` (`tests/unit/**`, sin red) y `db` (`tests/db/**`, sin paralelismo entre
   ficheros). `npm test` ejecuta los dos. → *Configuración + salida de `npm test`.*
3. **Supabase local.** `supabase/` creado con `npx supabase init`; en su fichero de configuración, la confirmación
   de correo desactivada para el entorno local. → *`git diff` del fichero.*
   *(Aclaración del orquestador, ronda 1: la CLI 3.4.0 genera `supabase/config.jsonc`, no `config.toml`; se acepta
   el `.jsonc` y no se duplica la configuración.)*
4. **Credenciales sin exponerlas.** Un `globalSetup` del proyecto `db` obtiene la URL y la clave pública con
   `npx supabase status -o json` y las mete en `process.env` sin imprimirlas. Si Supabase local no está en marcha,
   el proyecto `db` **falla** con un mensaje claro («arranca Supabase local: npx supabase start»); nunca se salta en
   silencio. → *Ejecución con Supabase parado (falla con ese mensaje) y en marcha (pasa).*
5. **Pruebas de humo.** Una en `tests/unit/` y otra en `tests/db/` que, con la clave pública, registra un usuario con
   un correo único y comprueba que hay sesión. → *Salida de `npm test`.*
6. **Higiene.** Lo que genera Supabase local y no debe versionarse queda en `.gitignore`; `docs/ideas.md` creado
   (vacío, con su título). Ninguna dependencia nueva sin justificar.

**Excepción**: tarea de infraestructura, sin prueba roja previa (ver `CLAUDE.md`).

**Fuera de alcance**: esquema de negocio, Testing Library, validación de entrada (llegan con sus tareas).

---

## T-02 · Tiendas y productos con RLS

**Objetivo**: que cada usuario tenga una tienda y gestione sus productos, sin poder ver ni tocar nada de otra
tienda, garantizado por la base de datos (RLS) y no solo por la app.

**Criterios de aceptación**:

1. **Esquema por migración** en `supabase/migrations/`: tablas `shops`, `shop_members` (un usuario pertenece a una
   sola tienda: `user_id` único) y `products` (`shop_id`, `name`, `sku` único **dentro de la tienda**,
   `price_cents` entero ≥ 0, `stock_on_hand` entero ≥ 0, `stock_reserved` entero ≥ 0 y ≤ `stock_on_hand`,
   `low_stock_threshold` entero ≥ 0, marcas de tiempo). Identificadores en inglés. → *`npx supabase db reset` aplica
   todo desde cero sin errores.*
2. **Alta de tienda**: una función SQL `create_shop(name)` que, para el usuario autenticado sin tienda, crea la tienda
   y su pertenencia en una sola transacción. Segundo intento del mismo usuario → error; sin sesión → error.
   → *Pruebas en `tests/db/`.*
3. **RLS en todas las tablas**, con políticas separadas por operación. Un usuario: ve y modifica solo los productos
   de su tienda; ve solo su propia fila de `shop_members` y su tienda; no puede crear un producto con el `shop_id` de
   otra tienda ni cambiar el `shop_id` de un producto suyo. → *Consulta de `pg_tables`/`pg_policies`: ninguna tabla
   de `public` sin RLS.*
4. **Aislamiento con dos** (R3): dos usuarios de dos tiendas. Cada uno lee y modifica sus productos (**control
   positivo**) y obtiene 0 filas de lo ajeno al leer, 0 filas afectadas al actualizar o borrar lo ajeno, y error al
   insertar en la tienda ajena. Sin sesión: 0 filas. → *Pruebas en `tests/db/` que primero fallan.*
5. **Restricciones en la base**: un `insert`/`update` directo con stock negativo, reservado mayor que el físico,
   precio negativo o SKU repetido en la misma tienda es rechazado por la base (el mismo SKU en otra tienda, aceptado).
   → *Pruebas en `tests/db/`.*
6. **Tipos generados** de la base en `src/lib/supabase/database.types.ts` (`npx supabase gen types typescript
   --local`), no escritos a mano.
7. `npm run verify` → `LIMPIO`.

**Prueba roja**: obligatoria (las pruebas de aislamiento y restricciones se ven fallar antes de la migración).

**Fuera de alcance**: reservas y pedidos (T-03, T-04), interfaz, capa de datos de la app.
