# Tareas

> Las define el orquestador (`CLAUDE.md`). Una tarea está hecha cuando cumple la «Definición de hecho» y tiene
> informe APROBADO en `docs/revisiones/`.

| Id | Tarea | Requisitos | Estado | Informe final |
|---|---|---|---|---|
| T-00 | Preparación: oráculo, Vitest y Supabase local | base de R1–R3, R5 | **aprobada** (ronda 2); criterio 1 en Linux pendiente (H4) → T-01 | [ronda 1 · RECHAZADO](revisiones/T-00-ronda-1.md) · [ronda 2 · APROBADO](revisiones/T-00-ronda-2.md) |
| T-01 | CI en GitHub Actions (Ubuntu): `npm run verify` con Supabase local en cada push; cierra H4 de T-00 | R5 | pendiente (necesita el repositorio en GitHub) | — |
| T-02 | Tiendas y productos con RLS: cada usuario, solo su tienda | R3 | **aprobada** (ronda 2), con 4 menores → T-02b y T-03 | [ronda 1 · RECHAZADO](revisiones/T-02-ronda-1.md) · [ronda 2 · APROBADO](revisiones/T-02-ronda-2.md) |
| T-02b | Endurecer pruebas del esquema: la PK de `shop_members` por lectura de `pg_constraint` (R2-1); el `with check` comparado por expresión completa (R2-3); rechazar nombres de tienda (y claves de idempotencia) de caracteres invisibles U+200B, U+FEFF y U+180E (R2-2, decisión del orquestador); reescribir «rechaza un update directo que deja el reservado por encima del físico», que desde T-03 falla por permiso y no por la restricción | R3 | pendiente | — |
| T-03 | Reserva atómica e idempotente (función SQL) | R1, R2 | **no aprobada** tras 4 rondas (commit `0dc7cce`): el rechazo final era un límite de PostgREST fuera de alcance; SEG-05 se acota y se reorienta en T-03b | [r1](revisiones/T-03-ronda-1.md) · [r2](revisiones/T-03-ronda-2.md) · [r3](revisiones/T-03-ronda-3.md) · [r4](revisiones/T-03-ronda-4.md) · todas RECHAZADO |
| T-03b | Simplificar la reserva a parámetros tipados normales, conservando su seguridad | R1, R2 | **aprobada** (ronda 1), con 2 menores → T-05. Decisión del orquestador: se retiran a propósito las pruebas de tipos erróneos (los convierte PostgREST antes de la función; SEG-05 acotado) | [ronda 1 · APROBADO](revisiones/T-03b-ronda-1.md) |
| T-04 | Confirmar (pedido), cancelar y caducar reservas | R1 | pendiente | — |
| T-05 | Capa de datos y Server Actions (auth + validación + resultado tipado). Incluye: traducir a mensajes de dominio los errores de la base (SKU duplicado, R2-4 de T-02; 42501 sin sesión → «inicia sesión»); validar en el servidor que la cantidad es entera y está en rango antes del `rpc`; casos `null` en las pruebas de reserva (H1 de T-03b); clientes tipados con `Database` (H2 de T-03b) | R1–R3 | pendiente | — |
| README | Límites conocidos de la plataforma (de T-03b): PostgREST responde con su propio texto cuando un valor no convierte al tipo del parámetro (`1.5`, `true`, uuid mal formado, enteros fuera de rango, NUL), PGRST202 si faltan o sobran claves, y coacciona `"5"` a 5. La app nunca lo provoca: valida antes en la Server Action | R5 | pendiente | — |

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

---

## T-03 · Reserva atómica e idempotente

**Objetivo**: que reservar stock sea imposible de romper: nunca se reserva más de lo disponible, ni con muchas
peticiones a la vez, y una reserva repetida (doble clic, reintento de red) se registra una sola vez.

**Criterios de aceptación**:

1. **Tabla `reservations`** por migración nueva: `shop_id`, `product_id`, `quantity` entero > 0, `status`
   (`pending`, `confirmed`, `cancelled`, `expired`), `idempotency_key` no vacía, `expires_at`, `created_by`, marcas de
   tiempo; `unique (shop_id, idempotency_key)`; la reserva y su producto son de la misma tienda (garantizado por la
   base). RLS: cada usuario **lee** solo las reservas de su tienda; **ningún cliente** inserta, modifica ni borra
   directamente (solo a través de la función). → *Catálogo + pruebas como usuario real.*
2. **Función `reserve_stock(product_id, quantity, idempotency_key)`** que, en una sola transacción, comprueba y
   aparta el stock con una actualización condicional (`stock_on_hand - stock_reserved >= quantity`) y crea la reserva
   `pending` con caducidad. Devuelve la reserva. → *Pruebas en `tests/db/`.*
3. **Concurrencia (R1)**: con stock disponible 5, **10 reservas simultáneas** de 1 unidad (usuarios de la misma
   tienda o el mismo usuario con claves distintas): exactamente 5 aceptadas, 5 rechazadas con el error de dominio
   «stock insuficiente», `stock_reserved = 5` y nunca negativo. La prueba se ejecuta **3 veces** seguidas en verde.
4. **Idempotencia (R2)**: la misma clave, en serie **y 5 a la vez**, crea **una** reserva y aparta el stock **una**
   vez; todas las llamadas devuelven la misma reserva. La misma clave con otro producto u otra cantidad → error de
   dominio «clave de idempotencia ya usada con otros datos».
5. **Aislamiento**: reservar un producto de otra tienda → el mismo error que un producto inexistente (no se revela
   que existe); sin sesión → error de permiso.
6. **Entradas inválidas** rechazadas por la función con error de dominio: cantidad 0, negativa, decimal o mayor de
   10.000; clave vacía, solo espacios o de más de 100 caracteres.
7. **Errores de dominio**: la función no deja salir texto de Postgres en los casos esperados (códigos y mensajes
   propios, documentados en la migración).
8. Tipos regenerados y `npm run verify` → `LIMPIO`.

**Prueba roja**: obligatoria (concurrencia e idempotencia se ven fallar antes de la función).

**Fuera de alcance**: confirmar, cancelar y caducar (T-04); capa de datos e interfaz (T-05 y siguientes).

---

## T-03b · Reserva con parámetros tipados (reorientación de T-03)

**Por qué**: T-03 endureció la RPC contra peticiones fabricadas que la app nunca envía (jsonb → text → bytea) por un
alcance mal definido de SEG-05, ya acotado. Se vuelve a la forma estándar de Supabase **sin perder la seguridad real**.

**Criterios de aceptación**:

1. **Migración nueva**: la RPC pública es `public.reserve_stock(p_product_id uuid, p_quantity integer,
   p_idempotency_key text)`, ejecutable solo por `authenticated`, `security definer` con `search_path = ''` (o
   invoker si basta), que reutiliza la lógica ya probada. Desaparecen la firma `bytea`, el análisis de JSON en la
   función y el código RS007. Ninguna otra firma de `reserve_stock` queda en la API.
2. **Se conserva y se sigue probando** (sin quitar ninguna aserción de estos temas): concurrencia (10 reservas
   simultáneas sobre stock 5 → exactamente 5, tres ejecuciones), idempotencia (serie y 5 a la vez; misma clave con
   otros datos → RS005), aislamiento (producto ajeno = inexistente, RS004; sin sesión → 42501), entradas de su tipo
   inválidas (cantidad 0, negativa o > 10.000 → RS001; clave vacía, solo espacios o > 100 caracteres → RS002),
   borrado de producto con reservas (RS006), privilegios (TRUNCATE/REFERENCES/TRIGGER revocados, auxiliares no
   ejecutables, `reservations` de solo lectura) y la prueba de claves repetidas deja de aplicar.
3. **Pruebas con `supabase-js`** (`supabase.rpc('reserve_stock', {...})`), como llamará la app; se retiran
   `tests/db/reservas-http.test.ts` y el ayudante de HTTP crudo, salvo lo que siga sirviendo.
4. Tipos regenerados; `npm run verify` → `LIMPIO`.

**Prueba roja**: las pruebas adaptadas a la firma nueva se ven fallar con el esquema actual (`bytea`) antes de la
migración.

**Fuera de alcance**: respuestas de la plataforma a peticiones fabricadas (ver SEG-05); confirmar/cancelar (T-04).
