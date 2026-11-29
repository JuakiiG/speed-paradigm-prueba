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
| T-04 | Confirmar (pedido), cancelar y caducar reservas | R1 | **no aprobada** tras 4 rondas (commit `4092880`): H1–H4 y la mitad de H5 cerrados; queda abierta la fiabilidad de la prueba de liberaciones simultáneas (H5 parte 1 y H6). **Decisión de la persona (29/11)**: no se abre una ronda 5; la prueba vuelve a la versión de la ronda 3 (la más sensible de las medidas) y el límite va al README | [r1](revisiones/T-04-ronda-1.md) · [r2](revisiones/T-04-ronda-2.md) · [r3](revisiones/T-04-ronda-3.md) · [r4](revisiones/T-04-ronda-4.md) · todas RECHAZADO |
| T-05 | **Acceso y tienda**: login, alta de tienda, salir, rutas protegidas, cliente tipado con `Database` (H2 de T-03b) y traducción de errores de la base (SKU duplicado, R2-4 de T-02; 42501 sin sesión → «inicia sesión»). La T-05 original se parte en T-05, T-06 y T-07 (ver «Reparto de la capa de la app») | R3, R4 | **aprobada** (ronda 3), con un menor → T-06 (H5: retirar `src/app/login/loading.tsx`, que cambia la redirección real de `/login` con sesión por una dentro de la respuesta) | [ronda 1 · RECHAZADO](revisiones/T-05-ronda-1.md) · [ronda 2 · RECHAZADO](revisiones/T-05-ronda-2.md) · [ronda 3 · APROBADO](revisiones/T-05-ronda-3.md) |
| T-06 | **Productos y stock bajo**: listado con disponible, alta, ajuste y aviso de stock bajo; navegación común del panel y el menor H5 de T-05 | R3 | **aprobada** (ronda 3), con 4 observaciones menores → repaso final (teclado, foco y «Cargando…» sin probar en navegador; `POST` sin sesión redirigido con 307) | [ronda 1 · RECHAZADO](revisiones/T-06-ronda-1.md) · [ronda 2 · RECHAZADO](revisiones/T-06-ronda-2.md) · [ronda 3 · APROBADO](revisiones/T-06-ronda-3.md) |
| T-07 | **Reservas y pedidos**: reservar (cantidad entera y en rango validada antes del `rpc`; casos `null`, H1 de T-03b), confirmar, cancelar, liberar caducadas al consultar y lista de pedidos | R1, R2 | pendiente | — |
| README | Límites conocidos de la plataforma (de T-03b): PostgREST responde con su propio texto cuando un valor no convierte al tipo del parámetro (`1.5`, `true`, uuid mal formado, enteros fuera de rango, NUL), PGRST202 si faltan o sobran claves, y coacciona `"5"` a 5. La app nunca lo provoca: valida antes en la Server Action. **De T-04**: el interbloqueo entre liberaciones simultáneas de reservas caducadas se evita por diseño (bloqueo de las reservas en orden de id); la prueba de estrés que lo vigila **no lo detecta de forma fiable** cuando se quita ese orden: entre 0 de 10 y 7 de 10 ejecuciones según la tanda (medidas de Develop y de Testing el 29/11, sin explicación para la diferencia). Con el orden puesto no ha fallado en ninguna medición | R5 | pendiente | — |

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

---

## T-04 · Confirmar, cancelar y caducar reservas

**Objetivo**: cerrar el ciclo de vida de una reserva sin que el stock se descuadre nunca: confirmarla la convierte
en pedido y descuenta el stock físico; cancelarla o dejarla caducar devuelve lo apartado.

**Decisiones del orquestador** (antes de empezar):

- **El pedido es la reserva confirmada.** No hay tabla `orders`: una tabla más no sirve a ningún requisito.
- **Caducidad sin tareas programadas**: no hay cron. Una reserva vencida no se puede confirmar, y su stock se libera
  con una función que la app llamará al consultar (T-05).
- **Códigos nuevos a partir de RS008** (RS007 está retirado y no se reutiliza).
- **Excepción acotada para probar el paso del tiempo**: un usuario no puede hacer que una reserva venza, así que la
  prueba de caducidad atrasa `created_at` y `expires_at` de **sus propias reservas** con `runLocalSql` contra
  Supabase local. Es la única preparación de datos permitida por esa vía (ver `CLAUDE.md`).

**Criterios de aceptación**:

1. **Migración nueva** con tres funciones, ejecutables solo por `authenticated`, `security definer` con
   `search_path = ''`, que resuelven la tienda con `auth.uid()` dentro:
   - `public.confirm_reservation(p_reservation_id uuid)` → la reserva.
   - `public.cancel_reservation(p_reservation_id uuid)` → la reserva.
   - `public.release_expired_reservations()` → cuántas reservas ha liberado (entero), solo de la tienda del usuario.
   → *Catálogo (`tests/db/`) + pruebas como usuario real.*
2. **Confirmar**: una reserva `pending` y no vencida pasa a `confirmed` y, en la misma transacción, el producto baja
   `stock_on_hand` y `stock_reserved` en su cantidad. El disponible (físico − reservado) no cambia.
3. **Cancelar**: una reserva `pending` (vencida o no) pasa a `cancelled` y el producto baja `stock_reserved` en su
   cantidad. El físico no cambia y el disponible sube.
4. **Caducar**: `release_expired_reservations()` pasa a `expired` todas las reservas `pending` con
   `expires_at <= now()` de la tienda del usuario y devuelve su stock; las no vencidas y las de otra tienda no se
   tocan (**control positivo y negativo**, con dos tiendas). Confirmar una reserva vencida → error de dominio
   «la reserva ha caducado», sin cambiar nada.
5. **Repetir no descuenta dos veces**: confirmar una reserva ya confirmada devuelve la misma reserva sin tocar el
   stock; cancelar una ya cancelada, igual. Confirmar una cancelada o caducada, o cancelar una confirmada o
   caducada → error de dominio «la reserva ya no está pendiente» (código distinto del de «no encontrada»).
6. **Concurrencia (R1)**: sobre la misma reserva, **5 confirmaciones a la vez** descuentan el stock una sola vez;
   **confirmar y cancelar a la vez** deja exactamente un ganador y el stock coherente con él
   (`0 <= stock_reserved <= stock_on_hand` siempre). La prueba se ejecuta **3 veces** seguidas en verde.
7. **Aislamiento**: confirmar o cancelar una reserva de otra tienda → el mismo error que una inexistente (no se
   revela que existe) y la reserva ajena queda intacta; sin sesión → 42501. Con dos usuarios de dos tiendas.
8. **Nada más se abre**: `reservations` sigue siendo de solo lectura para los clientes y `stock_reserved` no se
   puede escribir directamente; las funciones auxiliares que se creen no son ejecutables por los clientes.
9. **Errores de dominio** con código y mensaje propios en español, documentados en la migración; ningún texto de
   Postgres en los casos esperados.
10. Tipos regenerados y `npm run verify` → `LIMPIO`. Ninguna prueba existente se borra ni se debilita.

**Prueba roja**: obligatoria (las pruebas de confirmar, cancelar y caducar se ven fallar antes de la migración).

**Aclaraciones del orquestador tras la ronda 1** (RECHAZADO: H1–H3, pruebas que sobreviven a una mutación):

- **H3, qué es «fiable»**: con el bloqueo de la confirmación quitado, la prueba falla en **3 de 3** ejecuciones. No se
  pide orquestar transacciones a mano: basta con repetir la carrera lo suficiente dentro de la prueba, o con que la
  atomicidad no dependa de un solo bloqueo (actualización condicional, como en la reserva).
- **Criterio 6b, añadido por la observación O2**: **5 llamadas simultáneas** a `release_expired_reservations()` sobre
  varias reservas vencidas de la misma tienda terminan **sin error** (tampoco `40P01`), la suma de lo que devuelven es
  el número de reservas vencidas y el stock se libera **una sola vez**. La app la llamará en cada consulta (T-05): un
  interbloqueo sería un error en pantalla. Mecanismo estándar (orden de bloqueo determinista o `skip locked`); nada más.

**Tras la ronda 2** (RECHAZADO: H4 y H5; H1–H3 cerrados):

- **H4 es un error del orquestador**, no de Develop: en la ronda 2 le autoricé a corregir la migración de T-04 en el
  mismo fichero porque aún no tenía commit. Testing tiene razón: la práctica del repositorio (T-02, T-03) es una
  migración nueva por ronda, y es lo que deja el bucle a la vista. Se corrige así.
- **H5 no se arbitra rebajando TST-01.** Develop hace **un** intento acotado de que la prueba reproduzca el
  interbloqueo de forma fiable y, si el arreglo o una parte de él no se puede cubrir con una prueba que falle al
  quitarlo, lo **rebate con evidencia** (regla del arbitraje: decide Testing en la ronda siguiente y, si persiste, la
  persona). No se baja más capas por este caso: prioridad 2 de `CLAUDE.md`.

**Cierre (29/11, tras la ronda 4, RECHAZADO)**: Testing mantiene H5 parte 1 y añade H6: repetir la carrera en ocho
rondas más pequeñas bajó la sensibilidad de la prueba (de 7 de 10 a 2 de 20 con el orden de bloqueo quitado). Develop
midió 5 de 5; Testing no lo reproduce y la diferencia queda **sin explicar**. La persona decide no abrir una ronda 5:
el arreglo del interbloqueo está y Testing lo midió 10 de 10 sin error; lo que no se consigue es una prueba que lo
detecte siempre sin orquestar transacciones a mano. La tarea se cierra **no aprobada**, con sus cuatro informes.

**Después del cierre (29/11)**: Develop devuelve la prueba a una sola carrera (20 llamadas sobre 80 vencidas en 4
productos). Es una **reconstrucción**, no una copia: no quedaba el texto exacto de la ronda 3. Con el orden de bloqueo
quitado, Develop la mide en rojo **0 de 10** veces, frente al 7 de 10 que midió Testing con la versión original. Todas
las mediciones del día, con el orden quitado: 2 de 15 y 7 de 10 (Testing, rondas 2 y 3), 2 de 20 (Testing, ronda 4),
3 de 5, 5 de 5 y 0 de 10 (Develop). Conclusión honesta: **esta prueba no sirve para demostrar que el orden de bloqueo
hace falta**; sirve para comprobar que, con él, veinte liberaciones a la vez terminan sin error y liberan el stock una
sola vez (eso no ha fallado en ninguna medición). Se queda la versión simple, que además es la más rápida.

**Fuera de alcance**: capa de datos, Server Actions e interfaz (T-05); pruebas de tipos erróneos en los parámetros
(los convierte PostgREST antes de la función: SEG-05 acotado, como en T-03b); T-02b.

**Ficheros previstos**: una migración en `supabase/migrations/`, `tests/db/` (pruebas nuevas y, si hace falta,
ayudantes en `tests/db/support/`), `src/lib/supabase/database.types.ts`.

---

## Reparto de la capa de la app (decisión del orquestador, 29/11)

La T-05 original (capa de datos, Server Actions e interfaz entera) no cabe en una sesión de Develop. Se parte en
tres, cada una con su pantalla y sus pruebas: **T-05** acceso y tienda · **T-06** productos y stock bajo ·
**T-07** reservas y pedidos. Decisiones comunes a las tres:

- **Sin registro público**: solo inicio de sesión. El enunciado pide un usuario de prueba; las cuentas las crea el
  responsable en Supabase. El registro queda apuntado en `docs/ideas.md`.
- **Las funciones de `src/lib/data/` reciben el cliente de Supabase como argumento.** Así se prueban en `tests/db/`
  con un usuario real (sin sesión, de otra tienda y dueño) sin simular cookies; la Server Action solo crea el
  cliente de la petición, valida y delega.
- **Sin cliente de Supabase en el navegador**: todo pasa por Server Components y Server Actions. No se crea lo que
  no se usa.
- **El texto de un error de la base o de PostgREST nunca llega a la pantalla**: se traduce por su código a un
  mensaje en español; lo desconocido, a un mensaje genérico.
- Variables de entorno: los nombres de `.env.example`; ningún agente lee `.env.local`. `next build` no puede
  depender de que existan valores reales.

---

## T-05 · Acceso y tienda

**Objetivo**: que el usuario de prueba pueda entrar, crear su tienda la primera vez y salir, y que nadie sin sesión
vea nada. Es la base de R4.

**Criterios de aceptación**:

1. **Cliente de servidor** en `src/lib/supabase/` con `@supabase/ssr`, tipado con `Database` (cierra H2 de T-03b), y
   `src/proxy.ts` que solo refresca la sesión (sin autorización dentro). APIs de Next.js 16 según la guía instalada.
2. **`/login`**: formulario de correo y contraseña con Server Action. Credenciales erróneas → un mensaje único
   («Correo o contraseña incorrectos»), sin distinguir cuál falla. Con sesión, `/login` lleva al panel.
3. **Rutas protegidas**: todo lo que no sea `/login` exige usuario verificado **en el servidor**; sin sesión →
   redirección a `/login`. La comprobación está en la capa de datos o en el layout del servidor, no solo en el proxy.
4. **Alta de tienda**: un usuario con sesión y sin tienda llega a un formulario «Nombre de tu tienda» que llama a
   `create_shop`; con tienda, va al panel. Nombre vacío o demasiado largo → error asociado al campo.
5. **Salir**: botón que cierra la sesión y lleva a `/login`.
6. **Traducción de errores** en `src/lib/domain/` (función pura, 100 % probada en `tests/unit/`): los códigos de
   dominio (RS001–RS006, RS008–RS010), `42501` → «Inicia sesión para continuar», `23505` de SKU → «Ya existe un
   producto con ese SKU», y cualquier otro → mensaje genérico. Ningún texto original llega al resultado.
7. **Capa de datos** `src/lib/data/` con `server-only`: sesión actual y tienda del usuario como DTO mínimos.
   Probada en `tests/db/`: sin sesión → sin tienda y sin datos; con dos usuarios de dos tiendas, cada uno obtiene
   la suya (control positivo) y nunca la ajena.
8. **Interfaz** (UX-01, UX-02): cada campo con su `label`, errores con `aria-describedby`, foco visible, textos en
   español, estado de envío visible en los botones. Prueba con Testing Library de los dos formularios.
9. La página de inicio del esqueleto desaparece: `/` es el panel (de momento, el nombre de la tienda y la
   navegación a Productos, Reservas y Pedidos, aunque esas pantallas lleguen en T-06 y T-07).
10. `npm run verify` → `LIMPIO`. Dependencias nuevas, solo las de pruebas de interfaz y justificadas.

**Prueba roja**: obligatoria.

**Fuera de alcance**: registro, recuperación de contraseña, productos, reservas, despliegue.

**Aclaraciones del orquestador tras la ronda 1** (RECHAZADO: H1 bloqueante, H2–H4 mayores, H5–H6 menores):

- **H2 (`catch` en `setAll`)**: no se distingue el error por su texto. Lo simple es que no haga falta el `catch`: un
  cliente de **solo lectura** para Server Components (no escribe cookies por diseño; el proxy ya refresca la sesión) y
  otro para Server Actions, donde escribir cookies sí se puede y un fallo se propaga. Si Develop encuentra otra forma
  igual de simple, vale; lo que no vale es un `catch` que se trague cualquier cosa.
- **H3 y H4 (acciones y redirecciones sin prueba)**: se sigue la decisión común del reparto. La lógica de cada acción
  (validar y delegar) vive en funciones que reciben el cliente y los datos del formulario y devuelven un resultado
  tipado, probadas en `tests/db/` con un usuario real; la decisión de acceso (sin sesión → login, sin tienda → alta,
  con tienda → panel, con sesión en `/login` → panel) es una función pura probada en `tests/unit/`. La Server Action y
  el layout quedan como envoltorios de dos o tres líneas. No se simulan cookies ni el entorno de Next.
- **H6 y el criterio 6**: se **confirma** la traducción por contexto y se corrige la letra del criterio: `23505` es
  «Ya perteneces a una tienda» en el alta de tienda, «Ya existe un producto con ese SKU» **solo** en el contexto de
  producto, y el mensaje genérico en cualquier otro. No se adivina por el texto del error.
- **H5**: un `loading.tsx` sobrio basta.
- **Observación de Testing sobre `sb_secret_` en el historial**: medido por el orquestador con recuentos, sin mostrar
  valores: en todo el historial, 0 cadenas con forma de clave (`sb_secret_…`, `sb_publishable_…`), 0 JWT y 0 URL con
  credenciales reales (las 2 coincidencias del patrón son el propio patrón, en `testing.md` y en un informe). Las 11
  menciones de `sb_secret_` son el nombre del prefijo.

**Tras la ronda 2** (RECHAZADO: H3 reabierto, mayor; H5 reabierto en parte, menor; H1, H2, H4 y H6 cerrados):

- **H3, corrijo mi propia aclaración.** Dije «no se simula el entorno de Next» para no montar un servidor ni fabricar
  cookies en las pruebas, y eso sigue en pie. Pero sustituir `redirect` y las funciones de datos por dobles de prueba
  (`vi.mock`) para comprobar que cada envoltorio **obedece** la decisión es una prueba unitaria corriente, y es lo que
  falta: sin sesión → `redirect("/login")` en el layout y en la página del panel; con sesión en `/login` →
  `redirect("/")`; tras salir → `redirect("/login")`. Si un envoltorio no se deja probar así, se dice por qué y decide
  la persona; no se da por bueno a mano sin su decisión escrita.
- **H3, tienda ilegible**: `resolvePanelAccess` recibe el cliente como argumento, así que la rama de error se prueba
  con un cliente doble cuya lectura de la tienda falla. No hace falta provocar el error en la base.
- **H5, decisión del orquestador**: las páginas siguen bloqueando en el servidor (`instant = false`): no enseñar nada
  antes de decidir el acceso pesa más que un esqueleto de carga. El estado de espera visible es el del botón de cada
  formulario (ya probado). Si la guía instalada de Next confirma que un `loading.tsx` no se pinta nunca en estas
  rutas, es código muerto: se retira con su prueba y se dice en la entrega. El indicador de espera al navegar entre
  secciones se hace en T-06, cuando haya secciones a las que navegar, con la API que documente la guía instalada.
- **Límite de 72 bytes en la contraseña**: se acepta; es el máximo que admite el propio Auth.

**Tras la ronda 3** (APROBADO, con H5 menor abierto):

- Durante la ronda, el orquestador encontró **en el navegador** un defecto que ni Develop ni Testing habían visto: en
  cada carga de `/` y de `/login`, Next registraba `Date.now()` «while prerendering» (overlay «Blocking Route»). Lo
  introdujo la ronda 2. Develop lo corrigió en la misma ronda (`await connection()` antes de leer la sesión) y el
  registro del servidor quedó sin errores en el recorrido completo (medido por el orquestador y por Testing).
- **H5 (menor, a T-06)**: con `src/app/login/loading.tsx` presente, `/login` con sesión responde 200 con la
  redirección dentro de la respuesta en lugar de un 307, y sin sesión enseña «Cargando…» antes del formulario. Se
  retira en T-06 junto con su prueba, y se corrige el comentario de `src/app/login/page.tsx`.
- **No probado, queda para el repaso final**: modo producción (`next build` + `next start`), recorrido con teclado y
  foco visible, y si tras «Salir» queda en el DOM oculto algo de la página anterior (el orquestador lo vio una vez;
  Testing no lo reprodujo).

---

## T-06 · Productos y stock bajo

**Objetivo**: que el usuario vea y mantenga los productos de su tienda y sepa de un vistazo cuáles se agotan.

**Criterios de aceptación**:

1. **`/productos`**: tabla con nombre, SKU, precio (en euros, con formato español), stock físico, reservado,
   **disponible** (físico − reservado) y un aviso visible y con texto (no solo color) cuando el disponible es menor
   o igual que el umbral. Estado vacío con una llamada a crear el primero.
2. **Alta de producto** con Server Action: nombre, SKU, precio, stock físico y umbral de stock bajo. Validación en
   el servidor con un esquema (tipo, rango, longitud): precio y cantidades enteros ≥ 0 con máximo razonable, textos
   recortados y no vacíos. Errores por campo; SKU repetido → mensaje de dominio.
3. **Ajuste de un producto**: precio, stock físico y umbral. Bajar el físico por debajo del reservado → mensaje de
   dominio (lo rechaza la base), no un error genérico.
4. **Stock bajo en el panel** (`/`): lista de los productos bajo umbral, o «Todo en orden».
5. **Capa de datos**: listar, crear y ajustar reciben el cliente y devuelven DTO mínimos. En `tests/db/`: sin sesión
   → rechazado; el usuario de otra tienda no ve, no crea ni ajusta lo ajeno (0 filas o error) y el dueño sí
   (control positivo).
6. **Dominio puro** en `src/lib/domain/` (validación del formulario, cálculo de disponible y de stock bajo,
   formato del precio), probado en `tests/unit/` con límites: 0, negativos, decimales, `NaN`, cadenas, enormes.
7. Interfaz según UX-01 y UX-02, con prueba de Testing Library del formulario de alta.
8. **Pendiente de T-05 (H5)**: se retira `src/app/login/loading.tsx` con su caso de prueba y se corrige el comentario
   de `src/app/login/page.tsx`. `/login` con sesión responde con una redirección real (307) a `/`, y sin sesión no
   enseña ningún estado de carga antes del formulario. → *Medido por HTTP contra la app levantada.*
9. **Espera al navegar**: los enlaces entre secciones del panel muestran que la navegación está en curso, con la API
   que documente la guía instalada de Next 16. Las páginas nuevas siguen sin enseñar nada antes de decidir el acceso.
10. **Navegación común**: Productos, Reservas y Pedidos están en la cabecera del panel, con la sección actual marcada
    (`aria-current`), y la app se identifica en la pantalla de entrada (nombre y una línea de qué es).
11. `npm run verify` → `LIMPIO`.

**Prueba roja**: obligatoria.

**Fuera de alcance**: borrar productos, importar, imágenes, paginación, búsqueda.

**Aclaraciones del orquestador tras la ronda 1** (RECHAZADO: H1 y H2, mayores):

- **H1, dónde ocurre**: el orquestador hizo el mismo recorrido en Chrome (con JavaScript) a las 17:22–17:25: alta
  con datos inválidos, SKU repetido, alta válida, ajuste, login y salir respondieron 200, y el registro del servidor
  (39 líneas) no tiene ninguna línea `⨯`, `InvariantError` ni `500`. El 500 de Testing sale al enviar el formulario
  **sin JavaScript** (el envío nativo del navegador, con los campos ocultos `$ACTION_*`). No es un caso inventado: es
  lo que pasa si alguien pulsa «Entrar» o «Guardar» antes de que la página termine de hidratarse. Hay que arreglarlo
  y medir **los dos caminos**: el envío nativo por HTTP, como lo hizo Testing, y el del navegador.
- **Criterio 12, añadido por una medición del orquestador en Chrome**: tras «Salir», el documento de `/login` conserva
  **oculto** el contenido de la página anterior, con datos de la tienda (se encontraron el encabezado «Ferretería
  Prueba C» y el enlace «Martillo de carpintero», marcados como ocultos). Desaparece al entrar otro usuario, pero
  entre tanto cualquiera con ese navegador puede leerlo. Tras cerrar la sesión no debe quedar en el documento ningún
  dato de la sesión cerrada. Mecanismo estándar según la guía instalada; nada más.
- **Precio**: se acepta coma o punto como decimal y no se acepta separador de miles; el mensaje de error ya lo dice
  con un ejemplo. Se queda así.
- **Ficha de producto**: el criterio 3 pide ajustar precio, stock físico y umbral. La ficha deja además cambiar el
  nombre y el SKU. Se acepta (misma validación y mismo mensaje de SKU repetido); no se amplía más.

**Tras la ronda 2** (RECHAZADO: H3, mayor; H1 y H2 cerrados; criterio 12 y guarda de origen de `/salir` medidos):

- **H3 es el primer dato de producción del proyecto**: Testing levantó `next build` + `next start` y vio que las
  redirecciones de acceso salen como 200 con la redirección dentro de la respuesta, no como 307. En desarrollo eran
  307, y por eso nadie lo había visto. Desde ahora, **lo que dependa del modo se mide con `next start`**.
- **Se levanta una restricción del orquestador** (criterio 1 de T-05 y `develop.md`): el proxy ya no «solo refresca».
  Puede redirigir pronto (sin sesión → `/login`; con sesión en `/login` → `/`), que es la forma estándar de que la
  redirección ocurra antes de empezar a enviar la página. **No se relaja nada de seguridad**: la autorización sigue
  en la capa de datos, en cada página y en RLS (SEG-02 no cambia); el proxy es la primera barrera, no la única. Si
  Develop encuentra en la guía instalada otra forma igual de simple de conseguir el 307 real, vale.
- La guarda de origen de `/salir` usa la misma regla que Next en sus Server Actions (`Origin` contra
  `X-Forwarded-Host` o `Host`). **No probado en Vercel**: se comprueba en la tarea de despliegue.

**Tras la ronda 3** (APROBADO, sin hallazgos bloqueantes ni mayores):

- **H3 cerrado**: el proxy decide la redirección antes de empezar a renderizar (`proxyAction`, función pura). Con
  `next build` + `next start`, las rutas del panel sin sesión responden 307 a `/login` y `/login` con sesión, 307 a
  `/`. Medido por Develop, por Testing (puerto 4100, 17 de 17 comprobaciones) y por el orquestador (puerto 3200, por
  HTTP y con el recorrido completo en Chrome: entrar, alta, ajuste y salir; registro del servidor sin errores).
- `npm run verify` → `LIMPIO`, 345 pruebas en 37 ficheros, medido por el orquestador después del informe (29/11).
- **Observaciones menores de Testing, al repaso final** (no se abre tarea): O1, «Cargando…» al navegar, teclado, foco
  y modo oscuro siguen sin probar en navegador; O2, un `POST` sin sesión recibe 307 a `/login` (conserva el método);
  O3, un `POST /login` con sesión recibe 307 a `/`; O4, la 404 de un ajuste ajeno repite el texto que envió el propio
  usuario (ningún dato de la otra tienda).
- **No probado**: el refresco real del token por el proxy (token de acceso caducado con el de refresco válido) y la
  guarda de origen detrás de Vercel. Con sesión, `/reservas` y `/pedidos` responden 404 hasta T-07: los enlaces ya
  están en la cabecera.

---

## T-07 · Reservas y pedidos

**Objetivo**: que el usuario aparte stock para un cliente, lo confirme como pedido o lo cancele, desde la
pantalla, con las garantías de R1 y R2 que ya da la base.

**Criterios de aceptación**:

1. **Reservar** desde `/reservas`: producto (de los de la tienda, con su disponible) y cantidad. La Server Action
   valida **antes del `rpc`** que la cantidad es un entero entre 1 y 10.000 y que el producto es un uuid; incluye
   los casos `null` y campo ausente (H1 de T-03b).
2. **Idempotencia de extremo a extremo (R2)**: el formulario lleva una clave generada en el servidor al pintarlo;
   reenviar el mismo formulario (doble clic, reintento) no crea una segunda reserva ni aparta dos veces. Probado en
   `tests/db/` llamando dos veces a la función de datos con la misma clave.
3. **Stock insuficiente** → mensaje claro con el disponible actual; nada cambia.
4. **Lista de reservas pendientes**: producto, cantidad, cuándo caduca, y botones **Confirmar** y **Cancelar**.
   Al cargar la pantalla se llama a `release_expired_reservations()`, de modo que lo vencido ya no aparece como
   pendiente y su stock vuelve a estar disponible.
5. **Confirmar y cancelar** con Server Actions; los errores RS008–RS010 llegan traducidos (p. ej. «La reserva ha
   caducado»). Tras cada acción, la pantalla refleja el estado nuevo sin recargar a mano.
6. **`/pedidos`**: reservas confirmadas (producto, cantidad, fecha de confirmación). Estado vacío.
7. **Capa de datos**: reservar, confirmar, cancelar y listar reciben el cliente. En `tests/db/`: sin sesión →
   rechazado con el mensaje de «inicia sesión» (O1 de T-04: nunca el texto de PostgREST); usuario de otra tienda →
   mismo resultado que inexistente; dueño → aceptado.
8. Interfaz según UX-01 y UX-02, con prueba de Testing Library del formulario de reserva.
9. `npm run verify` → `LIMPIO`.

**Antes de empezar (lo aprendido en T-05 y T-06; se mide igual aquí)**:

- Lo que dependa del modo se mide con **`next build` + `next start`**, además de con `next dev`: códigos HTTP de
  `/reservas` y `/pedidos` sin sesión (307 a `/login`, lo da el proxy) y con sesión (200).
- Los formularios funcionan también con el **envío nativo** (sin JavaScript): reservar, confirmar y cancelar se
  miden por HTTP con los campos `$ACTION_*`, y no devuelven 500 (H1 de T-06).
- Una página que lee la hora (la caducidad) lo hace después de `connection()` o equivalente de la guía instalada:
  el registro del servidor no puede tener errores de prerenderizado (visto en T-05, ronda 2).
- Se reutiliza lo que ya hay: los dos clientes de Supabase, la traducción de errores por código y contexto, el
  estado de formulario, la navegación común. No se crea una segunda forma de hacer lo mismo.

**Prueba roja**: obligatoria.

**Fuera de alcance**: datos del cliente final, edición de una reserva, historial de canceladas, tiempo real.
