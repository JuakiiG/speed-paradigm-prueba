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
| T-07 | **Reservas y pedidos**: reservar (cantidad entera y en rango validada antes del `rpc`; casos `null`, H1 de T-03b), confirmar, cancelar, liberar caducadas al consultar y lista de pedidos | R1, R2 | **no aprobada** tras 4 rondas (commit `b067f2f`): las pantallas y la capa de datos están medidas en verde (H1, H2 y los menores, cerrados en la ronda 2); quedan abiertos H3 (el aviso de error no llega al HTML sin JavaScript en `next start`; traspasado a T-08) y H4 (límite de 10 s agotado de forma intermitente en pruebas que atrasan el tiempo; en el caso medido, un parón de todo el equipo, no una petición lenta). **Decisión de la persona (30/11)**: se cierra así y, antes de entregar, 20 `verify` seguidos con el equipo en calma | [r1](revisiones/T-07-ronda-1.md) · [r2](revisiones/T-07-ronda-2.md) · [r3](revisiones/T-07-ronda-3.md) · [r4](revisiones/T-07-ronda-4.md) · todas RECHAZADO |
| T-08 | **Avisos de validación también sin JavaScript**: en `next start`, el aviso de un error llega al HTML del envío nativo en login, productos y reservas (H3 de T-07; decisión de la persona del 30/11: arreglarlo aunque la entrega se retrase). Cambia la configuración de toda la app (`cacheComponents`) y vuelve a medir el acceso de T-05 y T-06. Incluye que el selector de producto no se vacíe tras un error | R4 | **aprobada** (ronda 2): 10 de 10 avisos en el HTML del envío nativo, rutas de datos dinámicas, dos tiendas sin filtraciones; cierra H3 de T-07. Un defecto visto después en el navegador → T-09 | [ronda 1 · RECHAZADO](revisiones/T-08-ronda-1.md) · [ronda 2 · APROBADO](revisiones/T-08-ronda-2.md) |
| T-09 | **La lista de pendientes se pone al día tras un rechazo**: si la reserva ya no está pendiente (otra pestaña, caducada), además del aviso desaparece la fila y se actualiza el disponible, sin recargar (criterio 5 de T-07; visto por el orquestador en Chrome con dos pestañas). En la ronda 2 se añadió que un fallo de resultado desconocido al reservar conserva la clave de idempotencia (criterio 6) | R1, R2 | aprobada (ronda 3) | [r1](revisiones/T-09-ronda-1.md) · [r2](revisiones/T-09-ronda-2.md) · [r3](revisiones/T-09-ronda-3.md) |
| T-10 | **Cada aviso dice de qué habla y no sobrevive a otra acción**: el aviso de una decisión rechazada nombra su reserva, se borra con la siguiente acción del usuario y se puede cerrar; el aviso de reservar tampoco se queda con un número caducado (observación del orquestador tras T-09; decisión de la persona del 30/11: arreglarlo antes del despliegue). Después se repite el sello | R1 | **aprobada** (ronda 4); en la ronda 2 el orquestador corrigió el destino del foco (no a un botón de acción) | [r1](revisiones/T-10-ronda-1.md) APROBADO · [r2](revisiones/T-10-ronda-2.md) RECHAZADO · [r3](revisiones/T-10-ronda-3.md) RECHAZADO · [r4](revisiones/T-10-ronda-4.md) APROBADO |
| T-11 | **«1 ud», no «1 uds»**: una función de dominio para la cantidad en singular y plural, usada en el aviso de T-10 y en las listas de pendientes y pedidos (visto por el orquestador en Chrome; decisión de la persona del 30/11: antes del sello) | R1 | **aprobada** (ronda 1), con un menor aceptado (m1: marcado interno de React) | [r1](revisiones/T-11-ronda-1.md) APROBADO |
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

**Decisiones del orquestador tras la ronda 1** ([informe](revisiones/T-07-ronda-1.md), RECHAZADO; 30/11):

- **H3 (aviso de error en el envío nativo) entra en la tarea.** El login ya pone el aviso en el HTML sin JavaScript
  y los formularios del panel no: hay una forma estándar que funciona en este mismo repositorio. Develop busca la
  diferencia con el login (diagnóstico acotado a 30 minutos) y la aplica a los formularios de `/reservas`. Si la
  causa es la misma en `/productos` (T-06, aprobada sin detectarlo) y el arreglo es el mismo cambio, **se amplía el
  alcance de T-07 a esos formularios**, con su prueba: no cuenta como REP-01. Si la causa resulta ser un límite de
  la plataforma y no una diferencia de nuestro código, Develop para y lo devuelve como Bloqueo, con la evidencia;
  no se baja otra capa.
- **m3 (sin `loading.tsx`) no aplica**, por la misma decisión de T-05 y T-06: las páginas del panel usan
  `instant = false` para no enseñar nada antes de decidir el acceso. «Cargando…» al navegar queda para el repaso
  final en navegador.
- **m1**: la guarda de sesión de la capa de datos lleva su prueba propia, con el patrón que ya usan las pruebas
  de envoltorios de `tests/unit/`.

**Decisión del orquestador antes de la ronda 2 (H3, devuelto por Develop como Bloqueo; 30/11)**:

- Develop midió que la diferencia no está entre el login y el panel, sino **entre modos**: con `next dev` el aviso
  llega al HTML del envío nativo en los tres formularios; con `next start`, en ninguno, tampoco en el login.
- **Medido por el orquestador** (`next build` + `next start`, puerto 3200, envío nativo del login con los campos
  vacíos): `POST /login` → 200; `role="alert"` en el HTML: 0; `aria-invalid="true"`: 0; `fieldErrors` solo en el
  payload. La premisa de la decisión anterior («el login ya lo pone») no se sostiene en modo producción.
- Por tanto se aplica la salida prevista: **no es una diferencia de nuestro código y no se baja otra capa**. El
  código sigue la guía instalada (`useActionState` en un Client Component). El alcance del envío nativo queda como
  está escrito en «Antes de empezar»: la acción se ejecuta o se rechaza bien y no devuelve 500. Que el aviso de un
  error de validación se vea **sin JavaScript** en modo producción no se cuenta como cumplimiento de UX-01: es
  **deuda cruzada** de T-05, T-06 y T-07 y va al README como límite conocido. Con JavaScript, el aviso lo cubren
  las pruebas de Testing Library; en navegador se comprueba en el recorrido de cierre.
- No se rebaja UX-01: lo que exige (etiqueta, error asociado al campo y anunciado, foco, controles nativos) se
  sigue midiendo con JavaScript, que es como la app se sirve.

**Decisión de la persona tras la ronda 2** ([informe](revisiones/T-07-ronda-2.md), RECHAZADO; 30/11):

- Testing no dio por demostrado que H3 sea un límite de la plataforma y lo escaló. **La persona decide investigarlo
  una ronda** (la 3), con tiempo acotado, antes de documentarlo como límite. Sustituye a la decisión anterior del
  orquestador en lo que se contradigan.
- Salidas posibles de la investigación: (a) hay una forma documentada de que el aviso llegue al HTML en
  `next start` → se aplica a los tres formularios (login, productos y reservas; el alcance de T-07 se amplía a
  ellos, con su prueba y su medida por HTTP); (b) la causa queda **demostrada** como comportamiento de la
  plataforma (con la cita de la guía o del código instalado y un experimento que lo aísle) → README, límite
  conocido; (c) nada concluyente en el tiempo dado → se dice tal cual y vuelve a la persona.
- H4 sigue su curso en la misma ronda: primero localizar en qué paso está la espera, después arreglar la causa.

**Resultado de la investigación (ronda 3) y decisión de la persona (30/11)**:

- Develop lo aisló con experimentos en un worktree temporal (entrega de la ronda 3, experimentos X0–X3): con la
  configuración actual, el envío nativo del login en `next start` da `role="alert"` 0; con `cacheComponents`
  desactivado (lo que obliga a quitar `partialPrefetching` e `instant` de las 6 páginas), da 1, con el texto
  visible y `aria-invalid="true"`, también en `/productos/nuevo`. La guía instalada no documenta ninguna forma de
  conseguirlo con `cacheComponents` activo.
- **La persona decide arreglarlo, aunque la entrega se retrase**: «es prioritario entregar algo en condiciones».
- **El orquestador lo saca de T-07 y abre T-08**: es un cambio de configuración de toda la app que reabre
  decisiones de T-05 y T-06 (qué se enseña antes de decidir el acceso), no cabe en la última ronda de una tarea de
  pantallas y necesita sus propios criterios y sus propias rondas. En T-07, H3 queda **abierto y traspasado a
  T-08**, no cumplido: T-07 no puede decir que cumple UX-01 en el envío nativo, y la entrega no sale sin T-08.

**Tras la ronda 3** ([informe](revisiones/T-07-ronda-3.md), RECHAZADO; 30/11):

- Testing no aceptó por su cuenta aprobar T-07 con H3 traspasado y pidió la decisión por escrito. **La persona
  acepta (30/11) que T-07 se apruebe aparte**, con H3 abierto y traspasado a T-08, que se hace justo después con
  sus propias rondas. La entrega no sale sin T-08.
- **H4 sigue abierto y es lo único que decide la ronda 4** (la última): en la primera de las tres `verify` de
  Testing saltó el límite de 10 s en otra prueba que atrasa el tiempo («an expired reservation leaves the pending
  list…»). Van 3 esperas en ejecuciones completas de Testing y 1 en 28 aisladas; Develop no la vio en 110
  ejecuciones ni el orquestador en 200 llamadas de lectura al CLI. Las tres pruebas que han fallado son de
  `tests/db/reservas-datos.test.ts` y las tres atrasan el tiempo y después llaman a la capa de datos.

**Tras la ronda 4** ([informe](revisiones/T-07-ronda-4.md), RECHAZADO; 30/11). **T-07 se cierra sin aprobar**:

- **Develop, ronda 4**: 12 `vitest run` completos con todas las peticiones registradas (13 764 peticiones, la más
  lenta de 178 ms; 360 llamadas al CLI, la más lenta de 2,7 s) y ninguna espera. Sin cambios de código: no había
  causa que arreglar.
- **Orquestador**: 200 llamadas de lectura y 300 de escritura al CLI, la más lenta de 3,3 s. Para que la medida
  ocurriera en las ejecuciones de Testing, las únicas donde había fallado, se preparó una sonda que no toca el
  repositorio (precarga de Node: cada `fetch` con su duración y cada parón del bucle de eventos).
- **Testing, ronda 4, con la sonda**: 3 `verify` y 7 `vitest run` limpios; la 8.ª ejecución agotó los 10 s en
  **una prueba de T-04** (`ciclo-reserva.test.ts`, «libera solo las vencidas de la tienda…»), no de T-07. En esa
  ejecución (12:26:22–12:28:45) ninguna petición tardó más de 566 ms; hubo 12 parones de proceso, cinco procesos
  a la vez sin poder ejecutar nada durante 6–6,8 s, el arranque tardó 38 s y la ejecución entera 143 s (las
  limpias, unos 68 s). La ventana coincide con una instalación de paquetes de otra sesión de trabajo en el mismo
  disco (12:26:10–12:27:32). **Es una coincidencia medida, no una causa demostrada**: no se midió el equipo (CPU,
  disco) y las tres esperas anteriores no tienen registro.
- **Postura de Testing**: no aprueba mientras `npm run verify` pueda dar `NO LIMPIO` sin que el código lo cause;
  pide demostrar la causa o estabilizar el equipo y después 20 `verify` seguidos en `LIMPIO`. **Postura de
  Develop**: no hay defecto de código que corregir; no lo reproduce.
- **Decisión de la persona (30/11)**: T-07 se cierra con su commit, **marcada como no aprobada por Testing**. H4
  queda escrito como parón del equipo bajo carga ajena. Antes de entregar, con T-08 hecha y sin otras sesiones
  trabajando, **20 `npm run verify` seguidos con la sonda** sobre el código final; si alguno falla, se mide el
  equipo en esa ventana antes de decidir nada. El límite de 10 s y las pruebas no se tocan.
- **Lo que sí queda de H4 en el repositorio** (rondas 2 y 3): las pruebas llaman al binario local del CLI en lugar
  de `npx` (de unos 3,3 s a 1,2 s por llamada) y la zona horaria de las pruebas unitarias es fija (`TZ: "UTC"`).
- **Medido por el orquestador después del informe (30/11)**: `npm run verify` → `LIMPIO`, 41 ficheros, 396 pruebas
  (12:36–12:38). Recorrido en Chrome contra `next build` + `next start` (puerto 3200), con el árbol quieto: sin
  sesión, `/reservas` lleva a `/login`; entrar, alta de tienda y de producto; reserva sin producto y con cantidad
  `0` → los dos avisos de campo; reserva de más unidades de las que hay → «No hay stock suficiente. Disponibles
  ahora: 10», con la **misma** clave de idempotencia en el formulario; reserva válida → aparece en Pendientes con
  su caducidad en hora de Madrid, el selector pasa a «disponible 6» y la clave es **nueva**; confirmar → sale de
  Pendientes y aparece en `/pedidos` («confirmado el 30 nov 2026, 12:42»); otra reserva y cancelar → el disponible
  vuelve a 6; `/productos` → físico 6, reservado 0, disponible 6; «Salir» → `/login` sin ningún dato de la tienda
  en el documento. El selector y el envío funcionan con el teclado. Registro del servidor: 0 líneas de error.
- **Defecto visto en el navegador, que ni Develop ni Testing podían ver** (pasa a T-08, criterio 10): tras un
  aviso de error del formulario de reserva (stock insuficiente), **el selector de producto vuelve a «Elige un
  producto»** aunque la cantidad sí se conserva; hay que volver a elegirlo. Reproducido dos veces, una eligiendo
  el producto con el teclado.

---

## T-08 · Avisos de validación también sin JavaScript

**Objetivo**: que en modo producción quien envía un formulario sin JavaScript (o antes de que la página termine de
hidratarse) vea el aviso de su error, en el login, en productos y en reservas. Cierra H3 de T-07.

**Origen**: H3 de T-07 (rondas 1 a 3) y el experimento X3 de Develop: con `cacheComponents` desactivado, el envío
nativo en `next start` trae el aviso en el HTML; con la configuración de hoy, no. **Decisión de la persona (30/11)**:
se arregla aunque la entrega se retrase. Sirve a R4: lo que se evalúa es la app en producción.

**Criterios de aceptación**:

1. **Configuración**: `cacheComponents` y `partialPrefetching` desactivados y `instant` retirado de las páginas, o
   la alternativa más pequeña que documente la guía instalada y consiga lo mismo. Cada cambio, contrastado con la
   guía. Lo que quede sin efecto o describa la configuración vieja (llamadas, comentarios, pruebas) se deja
   coherente; una prueba que afirmaba la decisión anterior se corrige **con su motivo en la entrega**, no se borra.
2. **El aviso llega al HTML del envío nativo** con `next build` + `next start` (medido por HTTP, sin contar los
   `<script>`), con su texto, `role="alert"` y, si es de campo, `aria-invalid="true"`: login (campos vacíos;
   credenciales erróneas), alta de tienda (nombre vacío), `/productos/nuevo` (stock `abc`; SKU repetido), ajuste de
   producto (físico por debajo del reservado), `/reservas` (cantidad `0`; stock insuficiente, con el disponible) y
   confirmar o cancelar una reserva que ya no está pendiente.
3. **Con JavaScript sigue igual**: las pruebas de Testing Library existentes, en verde y sin tocar sus aserciones.
4. **El acceso no cambia**, en `next dev` y en `next start`: rutas del panel sin sesión → 307 a `/login`; `/login`
   con sesión → 307 a `/`; con sesión → 200; `POST` sin cookies → 307 a `/login` sin cambios en la base; y **la
   respuesta a una petición sin sesión no contiene ningún dato de una tienda**.
5. **Ningún dato de un usuario se sirve a otro**: ninguna ruta con datos queda prerenderizada ni guardada entre
   peticiones. Medido con la tabla de rutas del build (las de datos, dinámicas) y con **dos usuarios de dos tiendas**
   alternando peticiones a `/`, `/productos`, `/reservas` y `/pedidos`: cada uno ve lo suyo (control positivo) y
   nada del otro.
6. **Tras «Salir»** (criterio 12 de T-06), el documento de `/login` no conserva nada de la sesión cerrada.
7. **La clave de idempotencia sigue naciendo en el servidor en cada pintado**: dos `GET /reservas` seguidos traen
   claves distintas; el reenvío del mismo formulario sigue apartando una sola vez. Registro del servidor sin
   errores en `next dev` y en `next start`.
8. **Prueba roja**: la medida del criterio 2 con la configuración actual (0 avisos) copiada antes de cambiar nada,
   y una prueba en `tests/unit/` que fije la configuración nueva y falle con la de hoy.
9. `npm run verify` → `LIMPIO`, tres veces seguidas.
10. **Tras un aviso de error, el formulario conserva todo lo que el usuario había puesto**, también el producto
    elegido en el selector de `/reservas` (hoy vuelve a «Elige un producto»; visto por el orquestador en Chrome al
    cerrar T-07). Con JavaScript (prueba de Testing Library que falle hoy) y en el envío nativo (medido por HTTP:
    la opción enviada sale marcada en el HTML de la respuesta).

**Fuera de alcance**: mecanismos propios para llevar el aviso (por la URL, por una cookie), rediseñar los
formularios, afinar la caché o el rendimiento.

**Si desactivar `cacheComponents` rompe algo de los criterios 4 a 7** y no se arregla con lo que documenta la guía
instalada, es un Bloqueo: Develop para y lo devuelve con la evidencia.

**Tras la ronda 1** ([informe](revisiones/T-08-ronda-1.md), RECHAZADO: H1, mayor; 30/11):

- Develop quitó Cache Components (`cacheComponents: false`, sin `partialPrefetching`, sin `instant` en las 8
  páginas y layouts, sin `connection()`), rehízo confirmar y cancelar como una sola acción con el estado en la
  lista (`PendingReservations`) y arregló el selector que se vaciaba (React reinicia el formulario tras la acción
  y no restaura un `<select>`; se remonta con una `key`).
- Testing lo midió sin hallazgos de seguridad: 10 de 10 avisos en el HTML del envío nativo con `next start` (con
  el código anterior, 0 de 5), todas las rutas de datos dinámicas, acceso en los dos modos, dos tiendas (16 de 16
  respuestas sin datos ajenos), `cache-control: private, no-store` en las respuestas con datos, y la acción nueva
  sin romper (id de otra tienda, inexistente, mal formado, decisión desconocida, sin sesión). **H1**: la acción
  nueva no tenía prueba; al intercambiar confirmar y cancelar seguían pasando las 263 pruebas unitarias.
- **Incidente de la revisión, contado tal cual**: un `npm ci` de Testing en un worktree temporal vació el
  `node_modules` del árbol principal (el worktree lo enlazaba) y lo restauró con otro `npm ci`. Medido por el
  orquestador: mismas versiones (next 16.4.6, react 19.3.0, vitest 5.1.2, CLI de Supabase 3.4.0) y `package.json`
  y `package-lock.json` sin cambios. Regla para las rondas siguientes: nunca `npm ci` donde se enlace el
  `node_modules` principal, y quitar el enlace antes de borrar el worktree.

**Tras la ronda 2** ([informe](revisiones/T-08-ronda-2.md), **APROBADO**, sin hallazgos bloqueantes ni mayores; 30/11):

- **H1 cerrado**: `tests/unit/envoltorios-reservas.test.ts` (9 pruebas). Con confirmar y cancelar intercambiados
  fallan 3; Testing añadió cinco mutaciones más y las seis quedan detectadas. Sin cambios en el código de la app.
- `npm run verify` → `LIMPIO`, 44 ficheros, 411 pruebas: tres veces Develop, tres veces Testing (con la sonda,
  sin ningún tiempo agotado) y una el orquestador después del informe (14:05–14:07), con la tabla de rutas de su
  build: todas dinámicas menos `/_not-found`.
- **Recorrido del orquestador en Chrome** contra `next build` + `next start` (puerto 3200), con el árbol quieto:
  sin sesión, las cuatro rutas del panel → 307 a `/login`; contraseña errónea → «Correo o contraseña incorrectos»,
  con el correo conservado y el foco en la contraseña; alta de tienda; alta de producto con stock `abc` → aviso
  en el campo y los cinco valores conservados; reserva de 9 con stock 5 → «No hay stock suficiente. Disponibles
  ahora: 5», y **el selector conserva el producto** (criterio 10), la cantidad y la clave; reserva válida →
  Pendientes, clave nueva; confirmar → `/pedidos`; `/productos` → físico 3, reservado 0, disponible 3; «Salir» →
  `/login` sin ningún dato de la tienda en el documento, y el botón atrás se queda en `/login`. Tras entrar ya no
  queda el formulario de login oculto en el documento (con Cache Components quedaba). Registro: 0 errores.
- **Observaciones menores de Testing, sin tarea**: O1, cuatro errores «Invalid Server Actions request» causados
  por sus propias peticiones fabricadas; O2, en el envío nativo la clave de idempotencia cambia tras un error (no
  contradice ningún criterio: la petición rechazada no guarda nada).
- **Defecto visto por el orquestador en el navegador, con dos pestañas** (pasa a T-09): si una reserva deja de
  estar pendiente en otra pestaña y aquí se pulsa Confirmar, el aviso «La reserva ya no está pendiente» aparece,
  pero **la fila sigue en la lista con sus botones y el selector sigue enseñando el disponible viejo** hasta que se
  recarga la página. La acción no vuelve a pedir los datos cuando la base rechaza la decisión. Es el criterio 5 de
  T-07 («la pantalla refleja el estado nuevo sin recargar a mano») en un caso que nadie había medido.
- **No probado**: sin JavaScript en un navegador real (medido por HTTP), refresco real del token, Vercel.

---

## T-09 · La lista de pendientes se pone al día tras un rechazo

**Objetivo**: que, cuando la base rechaza confirmar o cancelar porque la reserva ya no está pendiente, la pantalla
enseñe el aviso **y** el estado real, sin recargar a mano. Completa el criterio 5 de T-07. Sirve a R1 (lo que se ve
del stock es lo que hay).

**Criterios de aceptación**:

1. Tras un rechazo de confirmar o cancelar (reserva cancelada o confirmada en otra sesión, caducada o inexistente),
   la lista de pendientes y el disponible del selector quedan al día en la misma respuesta: la fila que ya no está
   pendiente desaparece y **el aviso sigue visible**. Con JavaScript y en el envío nativo.
2. Tras un rechazo por stock insuficiente al reservar, el disponible que enseña el selector coincide con el del
   aviso.
3. Una decisión desconocida sigue sin tocar nada.
4. Pruebas: la del envoltorio que hoy afirma que un rechazo no revalida se corrige **con su motivo** (afirmaba el
   defecto) y falla con el código de hoy; la de la lista sigue comprobando que el aviso no se pierde cuando la
   fila se va. Medido además por HTTP con **dos sesiones del mismo usuario** (dos juegos de cookies), que es
   como se vio en el navegador.
5. `npm run verify` → `LIMPIO`, tres veces seguidas.

**Prueba roja**: obligatoria.

**Fuera de alcance**: tiempo real, sondeo periódico, avisar de que otro usuario ha cambiado algo.

### Tras la ronda 1 (30/11) — Testing aprueba; el orquestador pide una ronda 2

- **Testing: APROBADO** ([informe](revisiones/T-09-ronda-1.md)), con un hallazgo menor (m1). Tres `npm run verify`
  en `LIMPIO` (412 pruebas en 44 ficheros), cinco mutaciones detectadas, medido por HTTP con dos sesiones del mismo
  usuario y con dos tiendas. Los criterios 1 a 5, tal como estaban escritos, se cumplen.
- **Por qué no se cierra aquí**: la entrega refresca los datos tras **cualquier** respuesta de error de reservar que
  no sea de un campo, y al refrescar la página pinta una **clave de idempotencia nueva**. Para un rechazo de la base
  (RS002–RS005) es correcto: la base ha contestado y no ha guardado nada. Pero `src/lib/data/reservations.ts:39`
  manda por el mismo camino los fallos **de resultado desconocido** (corte de red o tiempo agotado entre la app y la
  base, un código no previsto: `failure()` los traduce al mensaje genérico). En ese caso la reserva puede haberse
  guardado, y es justo el reintento para el que existe la clave (T-07, criterio 2: «doble clic, reintento»). Antes
  de T-09, con JavaScript, la clave se conservaba y el reintento devolvía la reserva ya hecha; con la entrega, el
  reintento lleva una clave nueva y puede apartar dos veces. Testing lo dejó como **«no probado»** (no se puede
  provocar por HTTP sin tocar la base). No es un fallo de Testing ni de Develop: **el criterio no lo pedía**; es un
  hueco de la definición de la tarea, que es del orquestador. Leído en el código por el orquestador, no medido.
- **Criterio 6 (nuevo)**: tras un fallo de **resultado desconocido** al reservar, el formulario que el usuario
  vuelve a enviar lleva **la misma clave** que el envío fallido, con JavaScript y en el envío nativo; si la primera
  llamada llegó a guardar la reserva, el reintento la devuelve y el stock se aparta **una sola vez**. Los rechazos
  de dominio de la base siguen refrescando lista y selector (criterios 1 y 2) y pueden estrenar clave. Pruebas: la
  del envoltorio para el fallo desconocido (con su mutación) y una en `tests/db/` con un cliente cuya primera
  llamada a `reserve_stock` se ejecuta de verdad y cuya respuesta se sustituye por un error sin código: el segundo
  envío con la clave que conserva el formulario devuelve la misma reserva y aparta una vez. Roja obligatoria.
- **m1** entra en la ronda 2: la prueba «keeps the same key after a refused reservation» solo comprueba que el
  formulario enseña la clave que recibe; tiene que decir lo que comprueba, y la política de la clave (cuándo se
  conserva y cuándo se estrena) tiene que estar fijada por una prueba que falle si cambia.
- **Dato para H4** (tiempo agotado intermitente de T-07): dos de las tres tandas de Develop (14:22:42 → 14:26:44)
  coincidieron con una instalación de paquetes de otra sesión en el mismo disco (14:23:15 → 14:25:27, hora dada
  por esa sesión) y las dos dieron `LIMPIO`. Las tres de Testing, sin instalaciones, también. Una instalación en
  el disco no basta para reproducirlo; la causa sigue sin demostrar.

### Tras la ronda 2 (30/11) — RECHAZADO

- **Testing: RECHAZADO** ([informe](revisiones/T-09-ronda-2.md)) por un hallazgo mayor, **H1 (TST-01)**: la capa de
  datos clasifica los errores de reservar por código (rechazo final RS001–RS005 frente a resultado desconocido),
  pero ninguna prueba falla si esa clasificación cambia. Tres mutaciones suyas quedan sin detectar: todo error es
  desconocido, RS005 deja de ser rechazo final (el usuario se quedaría bloqueado con una clave ligada a otros
  datos) y RS003 pasa a desconocido. El orquestador lo acepta tal cual: es la pieza de la que depende el criterio 6.
- **Lo demás, medido por Testing**: criterios 1, 2, 3 y 6 por HTTP en los dos caminos; seis mutaciones detectadas;
  tres `npm run verify` en `LIMPIO` (416 pruebas en 44 ficheros, 15:00:31 → 15:05:27). Retirar la prueba de m1 y
  sustituirla por dos **no debilita** la batería, a juicio de Testing.
- **Ronda 3**: pruebas con rechazos **reales** de RS003, RS004 y RS005 a través de `reserveStockFromForm` que fijen
  que no son resultado desconocido, y otra que fije que un código no previsto sí lo es. Roja obligatoria (las tres
  mutaciones de Testing tienen que hacerlas fallar).
- **Observación de Testing fuera de criterio**: si el usuario recarga la página tras un fallo de resultado
  desconocido, la clave se pierde. Se acepta como límite: una recarga es una página nueva. Al README.

### Tras la ronda 3 (30/11) — APROBADO

- **Testing: APROBADO** ([informe](revisiones/T-09-ronda-3.md)). H1 cerrado: ocho mutaciones suyas sobre la
  clasificación, seis detectadas por las pruebas nuevas contra la base; `src/` idéntico al de la ronda 2 (`cmp`),
  así que se apoya en la medición por HTTP de esa ronda. Tres `npm run verify` en `LIMPIO` (420 pruebas en 44
  ficheros, 15:37:01 → 15:42:16). Corrige además su ronda 2: la mutación X3 de entonces no era válida.
- **Dos menores que quedan abiertos, sin tarea**: m1, un error con código **ausente** (`undefined`) tratado como
  rechazo final no lo detecta ninguna prueba (el caso real, código vacío, que es lo que pone `postgrest-js` en un
  fallo de transporte, sí); m2, RS001 y RS002 no tienen prueba propia en la clasificación porque la validación de
  la app impide que lleguen a la base (28 de 28 entradas rechazadas no llaman a `rpc`, medido por Testing).
- **Oráculo del orquestador**: `LIMPIO`, `Test Files 44 passed (44)`, `Tests 420 passed (420)` (15:44:12 →
  15:46:02).
- **Recorrido del orquestador en Chrome** (`next start`, dos pestañas del mismo usuario, 15:47–15:48). Criterio 1:
  reserva de 2 en la pestaña A, cancelada en A; en la B, con la pantalla vieja, «Confirmar» → aviso «La reserva ya
  no está pendiente», **la fila desaparece** («No hay reservas pendientes») y el selector pasa a «disponible 6».
  Criterio 2: A reserva 5 (disponible 1); B, que aún enseña 6, pide 4 → «No hay stock suficiente. Disponibles
  ahora: 1», el selector pasa a «disponible 1» conservando producto y cantidad, la lista enseña la reserva de A y
  la clave del formulario es nueva (rechazo de la base). Confirmar desde B → `/pedidos` la lista y `/productos`
  queda en físico 1, reservado 0, disponible 1. Registro del servidor: 0 errores.
- **Observación del orquestador, sin tarea**: el aviso de una decisión rechazada sigue en pantalla hasta la
  siguiente decisión o hasta recargar, aunque entre medias la lista cambie por otra acción (se vio «La reserva ya
  no está pendiente» sobre una reserva distinta, recién llegada). Es cierto respecto de la acción que lo causó,
  pero puede confundir.
- **No probado**: el fallo de resultado desconocido en un navegador o por HTTP (no se puede provocar sin tocar la
  base: lo cubren la prueba del envoltorio y la de `tests/db/` con la respuesta sustituida); sin JavaScript en un
  navegador real; Vercel.

---

## Sello: 20 ejecuciones seguidas del oráculo (30/11)

Lo pidió la persona al cerrar T-07 sin aprobar por H4 (el tiempo agotado intermitente): antes de entregar, 20
`npm run verify` seguidos con el equipo en calma, sobre el código final.

- **Sobre qué**: commit `72d1faf` (T-09), árbol limpio. Con la sonda de diagnóstico cargada desde fuera del
  repositorio (`NODE_OPTIONS=--import`), que registra cada petición y cada parón de proceso de más de 1,5 s.
- **Resultado**: **20 de 20 `LIMPIO`**, de 15:51:53 a 16:30:27; en las 20, `Test Files 44 passed (44)` y
  `Tests 420 passed (420)`. Ningún tiempo agotado en los 20 registros. La tanda más larga, 2 min 34 s; la más corta,
  1 min 35 s.
- **Condiciones**: la otra sesión que había instalado paquetes en el mismo disco estuvo parada (cerró a las 16:04);
  otras tres sesiones de otros proyectos seguían abiertas en reposo, no cerradas.
- **Lo que enseña la sonda en una tanda sana**: entre 18 y 24 parones por tanda, de 1,5 a 4,7 s, al arrancar cada
  grupo de procesos (uno por proceso). Un solo parón más largo, de 6,8 s en un único proceso a los 17 s de empezar
  la tanda 05 (por su posición, la fase de tipos; deducido, no probado), sin efecto. En el fallo de T-07 fueron
  cinco procesos parados más de 6 s a mitad de las pruebas.
- **Observación sin tarea**: al final de cada tanda, un proceso de `next build` intenta llamar a servicios externos
  (telemetría de Next y avisos de seguridad del registro de npm). Las llamadas fallan o tardan (dos agotaron 10 s) y
  no cambian el resultado. No es una prueba ni toca la base.
- **Conclusión**: H4 no se ha reproducido en 20 tandas en calma, ni en las 9 de T-09 (Develop y Testing), dos de
  ellas con una instalación en marcha en el mismo disco. **La causa sigue sin demostrar.**
- **Superado por T-10**: el sello se hizo sobre `72d1faf`; como T-10 toca el código, se repite sobre el commit final.

---

## T-10 · Cada aviso dice de qué habla y no sobrevive a otra acción

**Objetivo**: que un aviso de error de la pantalla de reservas sea siempre verdad sobre lo que enseña la pantalla.
Hoy el aviso de una decisión rechazada vive en el estado de toda la lista (`pending-reservations.tsx:16`), no dice a
qué reserva se refiere y se queda hasta la siguiente decisión: el orquestador vio «La reserva ya no está pendiente»
encima de una reserva distinta, recién llegada (T-09, recorrido en Chrome). El aviso del formulario de reservar
(`reserve-form.tsx:62`) sigue el mismo patrón: «Disponibles ahora: 1» puede quedarse en pantalla después de que otra
acción cambie ese número. Sirve a R1 (lo que se ve del stock es lo que hay). **Decisión de la persona (30/11)**:
arreglarlo antes del despliegue; no se deja como límite.

**Criterios de aceptación**:

1. **El aviso de una decisión rechazada nombra su reserva**: producto y cantidad, por ejemplo «No se pudo
   confirmar la reserva de Cafetera (2 uds): ya no está pendiente.» (el texto exacto es de Develop; tiene que decir
   la acción, el producto, la cantidad y el motivo). El nombre y la cantidad los lee **el servidor** en la base, con
   el cliente del usuario y RLS; **nunca** salen de un campo del formulario (un formulario fabricado no puede poner
   texto en el aviso). Si la reserva no se puede leer (inexistente o de otra tienda), el aviso es genérico, sin
   nombre, y **no distingue** «no existe» de «es de otra tienda» (R3: no se filtra nada de otra tienda).
2. **Un aviso no sobrevive a otra acción del usuario en la pantalla**: tras una reserva aceptada o una decisión
   aceptada o rechazada sobre otra reserva, el aviso anterior de la lista **y** el del formulario de reservar
   desaparecen (cada acción enseña solo su propio resultado). Se mantiene lo de T-09: cuando la fila sale de la
   lista **por el propio rechazo**, el aviso de ese rechazo sigue visible en la misma respuesta.
3. **Se puede cerrar**: con JavaScript, el aviso de la lista tiene un botón «Cerrar» (nombre accesible, alcanzable
   con el teclado y con foco visible) que lo quita sin llamar al servidor. Sin JavaScript no hace falta: cada envío
   nativo devuelve una página nueva con solo el aviso de esa acción (medirlo).
4. **No cambia nada de lo aprobado**: la política de la clave de idempotencia de T-09 (criterio 6: tras un fallo de
   resultado desconocido el formulario reenvía la misma clave; tras un rechazo de la base, clave nueva), el refresco
   de lista y selector tras un rechazo (T-09, criterios 1 y 2), los avisos en el envío nativo (T-08) y el
   aislamiento entre tiendas. **Borrar el aviso del formulario no puede borrar la clave conservada** tras un fallo
   de resultado desconocido: se comprueba expresamente.
5. **Pruebas**: roja obligatoria para 1 y 2. Una prueba contra la base (`tests/db/`) con **dos usuarios de dos
   tiendas**: el rechazo sobre una reserva de la otra tienda no enseña su producto. Medido además por HTTP con dos
   sesiones del mismo usuario (como T-09), en los dos caminos (con JavaScript y envío nativo), con `next build` +
   `next start` en el puerto **3300** (el 3200 es del orquestador).
6. `npm run verify` → `LIMPIO`, tres veces seguidas.

**Fuera de alcance**: tiempo real, sondeo periódico, avisos que caducan solos por tiempo, avisar de cambios de otro
usuario. Lo que no sirva a estos criterios, a `docs/ideas.md`.

**Ficheros previstos**: `src/app/(panel)/reservas/` (`actions.ts`, `pending-reservations.tsx`, `reserve-form.tsx`,
y lo que haga falta para que los dos avisos sepan de la otra acción), `src/lib/data/reservations.ts`, sus pruebas
en `tests/`.

### Durante la ronda 1 de Develop (30/11) — bloqueo resuelto y una aclaración

- **Bloqueo**: Develop no pudo arrancar `next start` en 3300 con las dos variables públicas del Supabase local
  (leídas de `npx supabase status -o json` sin imprimirlas): el control de permisos lo denegó y Develop no buscó otra
  vía. **La persona lo autoriza (30/11)** para `localhost` (3300 subagentes, 3200 orquestador), con las mismas
  reglas: los valores no se imprimen ni se escriben en ningún fichero. Como son `NEXT_PUBLIC_*`, el `next build` de
  la medición también se hace con ellas en el entorno.
- **Aclaración del criterio 3** (del orquestador; faltaba en la definición): sin JavaScript, el botón «Cerrar» **no
  puede quedar en la página sin hacer nada**. O no se ve hasta que la página tiene JavaScript, o funciona también
  sin él. Un control que no responde es un defecto de usabilidad.

### Tras la ronda 1 (30/11) — Testing aprueba; el orquestador pide una ronda 2

- **Testing: APROBADO** ([informe](revisiones/T-10-ronda-1.md)), con dos menores: m1, falta una prueba para una
  reserva **confirmada** de la otra tienda (sondeada: da el mismo «Reserva no encontrada» que una inexistente; el
  comportamiento es correcto, solo falta fijarlo); m2, observación sobre el registro de errores de
  `readReservationName`. Tres `npm run verify` en `LIMPIO` (48 ficheros, 437 pruebas, 18:55:10 → 19:00:29),
  mutaciones detectadas y 24 comprobaciones por HTTP sin fallos, en los dos caminos, con dos sesiones y dos tiendas.
  Comprobado por el orquestador: los dos envíos con la misma clave eran de 2 unidades y el reservado sube +2 en
  total (R2 se cumple).
- **Oráculo del orquestador**: `LIMPIO`, `Test Files 48 passed (48)`, `Tests 437 passed (437)` (19:15:55 →
  19:17:36).
- **Recorrido del orquestador en Chrome** (`next start` en `127.0.0.1:3200`, dos pestañas del mismo usuario,
  19:18–19:22; usuario desechable de Supabase local). Criterio 1: reserva de 2 cancelada en B; en A, «Confirmar» →
  «No se pudo confirmar la reserva de Martillo (2 uds): ya no está pendiente.», la fila sale y el selector pasa a
  «disponible 10». Criterio 2, en los dos sentidos: con el aviso de la lista visible, una reserva rechazada por stock
  deja solo «No hay stock suficiente. Disponibles ahora: 10»; con ese aviso visible, una reserva aceptada lo quita, y
  una decisión aceptada también (0 avisos). Criterio 3: «Cerrar» se alcanza con Tab desde «Reservar», con
  `:focus-visible` y contorno sólido, y Enter quita el aviso (0 avisos). Registro del servidor: 0 errores.
- **Por qué no se cierra aquí**: tras pulsar «Cerrar» con el teclado, el botón desaparece y **el foco cae en
  `<body>`** (medido: `document.activeElement` = `BODY`). Quien navega con teclado o lector de pantalla pierde su
  sitio y vuelve al principio de la página. No es un fallo de Testing ni de Develop: el criterio 3 pedía «alcanzable
  con el teclado» y **no decía adónde va el foco al cerrar**. Es un hueco de la definición, del orquestador.
- **Criterio 7 (nuevo)**: al cerrar el aviso de la lista, el foco pasa a un sitio estable y con sentido (el
  encabezado «Pendientes», o el primer control de la lista si lo hay), nunca a `<body>`. Prueba roja obligatoria.
- **Corrección del criterio 7 antes de pasar la ronda 2 a Testing** (del orquestador): la entrega llevó el foco al
  primer botón «Confirmar», lo que la redacción permitía («o el primer control de la lista»). Es un riesgo: quien
  cierra con Enter y vuelve a pulsar Enter **confirma una reserva sin querer**, y confirmar no se deshace. El
  criterio queda así: el foco pasa **siempre al encabezado «Pendientes»** (no interactivo, `tabIndex={-1}`), haya o
  no reservas, **nunca a un botón de acción**, y el destino del foco **se ve** (sin quitarle el contorno). Error de
  definición del orquestador, no de Develop.
- **m1 entra en la ronda 2**: prueba en `tests/db/` del rechazo sobre una reserva **confirmada** de la otra tienda
  (mensaje genérico, sin su producto). m2 se queda como observación.

### Tras la ronda 2 (30/11) — RECHAZADO

- **Testing: RECHAZADO** ([informe](revisiones/T-10-ronda-2.md)) por un hallazgo de gravedad M, **H1 (TST-01)**: la
  prueba del foco reproduce el encabezado «Pendientes» en su propio componente y no usa el de `page.tsx`. Quitar
  `tabIndex={-1}` del `<h2>` real o cambiar su `id` deja las pruebas en verde, y en el navegador el foco volvería a
  `<body>`. El orquestador lo acepta tal cual.
- **Lo demás, medido por Testing**: m1 cerrado (la prueba nueva falla con su mutación); tres `npm run verify` en
  `LIMPIO` (48 ficheros, 440 pruebas, 19:41:24 → 19:46:31); las 24 comprobaciones HTTP de la ronda 1, sin fallos, con
  el servidor solo en `127.0.0.1`.
- **Ronda 3**: que la prueba use el encabezado real (por ejemplo, un componente «Pendientes» que importen `page.tsx`
  y la prueba) y falle con las dos mutaciones de Testing (sin `tabIndex`; otro `id`). Roja obligatoria.

### Tras la ronda 3 (30/11) — RECHAZADO; decisión del orquestador para la ronda 4 (la última)

- **Testing: RECHAZADO** ([informe](revisiones/T-10-ronda-3.md)) por **H2 (TST-01, M)**, residuo de H1: las pruebas
  ya usan el componente real `TituloPendientes`, pero nada comprueba que `page.tsx` lo pinte (Q6, un `<h2>` escrito a
  mano; Q7, sin encabezado: 8 de 8 en verde, y con Q7 el foco cae en `<body>`). **m1 (UX-01)**: `page.tsx` sigue con
  `aria-labelledby="pendientes"` escrito a mano; si cambia el id del componente, la sección se queda sin nombre
  accesible. Lo demás, medido por Testing: 24 de 24 comprobaciones HTTP sin fallos, tres `LIMPIO` (440 pruebas,
  19:56:42 → 20:01:35).
- **Diagnóstico del orquestador**: el hallazgo es legítimo, pero no se cierra añadiendo una prueba más, sino con la
  causa: **el encabezado vive en `page.tsx` y quien le pone el foco vive en `pending-reservations.tsx`**. Dos
  ficheros comparten un contrato (el id y el `tabIndex`) que ninguna prueba ve entera. Prioridad 2 de `CLAUDE.md`:
  se simplifica la estructura, no se añaden capas de pruebas.
- **Ronda 4 (criterio 7, forma final)**: la sección «Pendientes» **completa** (`<section aria-labelledby>`, el
  encabezado con `tabIndex={-1}`, el aviso, la lista y su caso de error de lectura) es **un solo componente**, dueño
  de su id, de su encabezado y del foco. `page.tsx` solo le pasa datos y no escribe ningún id, encabezado ni
  `aria-labelledby` de esa sección. Las pruebas renderizan ese componente tal cual y fallan si el foco no acaba en
  su encabezado, si la sección pierde su nombre accesible o si desaparece el encabezado (Q3, Q4, Q6 y Q7 de Testing,
  adaptadas al componente). **Lo que queda fuera, a propósito**: una prueba unitaria de `page.tsx` (es un Server
  Component que lee la base). Que la página pinte la sección lo cubren la medición por HTTP (el HTML servido trae la
  sección con su encabezado y `tabindex="-1"`) y el recorrido del orquestador en Chrome. Si la ronda 4 sale
  RECHAZADO, se escala a la persona (`CLAUDE.md`, «Límite»).

### Tras la ronda 4 (30/11) — APROBADO

- **Testing: APROBADO** ([informe](revisiones/T-10-ronda-4.md)), sin hallazgos B ni M y sin menores nuevos (m2 de
  la ronda 1 sigue como observación). H2 y m1 de la ronda 3, cerrados por la causa: la sección «Pendientes» es un
  solo componente (`seccion-pendientes.tsx`). Mutaciones Q3, Q4, Q6, Q7, Q9, Q10 y Q11 detectadas por las pruebas
  unitarias; **Q12** (`page.tsx` no usa la sección) no la ve ninguna prueba unitaria, como se decidió, pero sí la
  medición HTTP contra un build mutado (`TOTAL 3 comprobaciones, 3 fallos`). Regresión de las rondas 1 a 3: 24 de 24
  comprobaciones HTTP sin fallos, en los dos caminos. Tres `npm run verify` en `LIMPIO` (48 ficheros, 443 pruebas,
  hasta las 20:20:26).
- **Oráculo del orquestador**: `LIMPIO`, `Test Files 48 passed (48)`, `Tests 443 passed (443)` (20:27:02 →
  20:28:51).
- **Recorrido del orquestador en Chrome** (`next start` en `127.0.0.1:3200`, dos pestañas del mismo usuario,
  20:30–20:36). Con la lista vacía: rechazo → «No se pudo confirmar la reserva de Martillo (2 uds): ya no está
  pendiente.»; Tab desde «Reservar» llega a «Cerrar»; Enter → foco en `H2#pendientes`, `:focus-visible` verdadero,
  contorno sólido, 0 avisos. **Con reservas en la lista** (dos reservas, la de 1 ud cancelada en B y confirmada en
  A): aviso con «(1 uds)», la fila de 3 uds sigue; Enter en «Cerrar» → foco en el encabezado; **un segundo Enter no
  hace nada** (la reserva de 3 uds sigue pendiente, 0 avisos). Registro del servidor: 0 errores. Servidor parado
  por PID.
- **Observación del orquestador, sin tarea todavía**: el texto dice «1 uds» (en el aviso de T-10 y, desde T-07, en
  las listas de pendientes y de pedidos). Se pregunta a la persona si se corrige antes del sello.

- **Decisión de la persona (30/11)**: se corrige antes del sello, en T-11, para que un solo sello cubra T-10 y T-11.

**Después de aprobarla**: el orquestador recorre la pantalla en Chrome con dos pestañas, quita del README el
límite «el aviso se queda hasta la siguiente decisión» y repite el sello de 20 `verify` sobre el commit final.

---

## T-11 · «1 ud», no «1 uds»

**Objetivo**: que la cantidad se escriba bien en singular y en plural en toda la interfaz. Hoy se escribe «1 uds» en
tres sitios (visto por el orquestador en Chrome tras T-10): el aviso de una decisión rechazada
(`src/lib/domain/decision-refusal.ts:24`), la lista de pendientes (`pending-reservations.tsx:64`) y la lista de
pedidos (`src/app/(panel)/pedidos/page.tsx:45`). Sirve a la usabilidad de R1 (lo que se ve del stock se lee bien).
**Decisión de la persona (30/11)**: corregirlo antes del sello.

**Criterios de aceptación**:

1. Una sola función de dominio, pura, sin E/S (p. ej. `formatUnits(cantidad)` en `src/lib/domain/`), que devuelve
   «1 ud» para 1 y «N uds» para cualquier otro entero positivo. La usan los tres sitios; no queda ningún «uds»
   escrito a mano junto a una cantidad en `src/` (comprobado con `grep`).
2. Pruebas unitarias de la función (1, 2, 10) y de los tres sitios con cantidad 1 y con cantidad 2. **Roja
   obligatoria**: con el código de hoy, la cantidad 1 enseña «1 uds».
3. No cambia nada más: textos, avisos, clave de idempotencia, foco y sección de T-10, dos tiendas. Las pruebas que
   hoy esperan «(2 uds)» siguen igual; las que esperen «1 uds», si las hay, se corrigen **con su motivo**.
4. Medido por HTTP (envío nativo, `next start -p 3300 -H 127.0.0.1`): con una reserva de 1 unidad, la lista de
   pendientes dice «1 ud»; tras un rechazo sobre ella, el aviso dice «(1 ud)»; tras confirmarla, la lista de pedidos
   dice «1 ud».
5. `npm run verify` → `LIMPIO`, tres veces seguidas.

**Fuera de alcance**: cualquier otro cambio de redacción; i18n (fuera de alcance del producto).

**Después de aprobarla**: el orquestador recorre las dos listas en Chrome y lanza **un solo sello** de 20 `verify`
sobre el commit final, que cubre T-10 y T-11.

### Tras la ronda 1 (30/11) — APROBADO

- **Testing: APROBADO** ([informe](revisiones/T-11-ronda-1.md)), sin hallazgos B ni M. Cinco mutaciones detectadas
  (siempre «uds», siempre «ud», «uds» a mano en pendientes y en el aviso, salida de la lista de pedidos cambiada).
  HTTP en los dos caminos: 13 comprobaciones de T-11 y las 24 de regresión de T-10, sin fallos; `/pedidos` sin
  sesión → 307 a `/login`, sin tienda → 307 a `/`. Tres `npm run verify` en `LIMPIO` (50 ficheros, 451 pruebas,
  21:20:07 → 21:24:59).
- **m1, aceptado por el orquestador**: al extraer la lista de pedidos, cambian los comentarios internos que React
  pone en el HTML (`<!-- -->`) alrededor de la cantidad; el texto visible es el mismo. El criterio 3 («no cambia
  nada más») se lee como **texto visible y comportamiento**, no como bytes del marcado interno de React.
- **No probado** (según Testing): la comparación byte a byte con un build de HEAD (el control de permisos denegó
  enlazar `node_modules` en una copia y no se buscó otra vía).
- **Oráculo del orquestador**: `LIMPIO`, `Test Files 50 passed (50)`, `Tests 451 passed (451)` (21:29:11 →
  21:30:54).
- **Recorrido del orquestador en Chrome** (`next start` en `127.0.0.1:3200`, 21:31): pendientes «Martillo · 3 uds» y
  «Martillo · 1 ud»; confirmada la de 1 ud, `/pedidos` enseña «Martillo · 1 ud · confirmado el 30 nov 2026, 21:31».
  Registro del servidor: 0 errores. Servidor parado por PID.

---

## Sello sobre el código final: 20 ejecuciones seguidas del oráculo (30/11, tras T-11)

Repite el sello de `72d1faf`, que T-10 y T-11 dejaron atrás al tocar el código.

- **Sobre qué**: commit `3f3b50a` (T-11), árbol limpio, con la misma sonda de diagnóstico (`NODE_OPTIONS=--import`,
  desde fuera del repositorio) y las variables públicas del Supabase local solo en el entorno del proceso.
- **Resultado**: **20 de 20 `LIMPIO`**, de 21:32:14 a 22:06:08; en las 20, `Test Files 50 passed (50)` y
  `Tests 451 passed (451)`, ningún tiempo agotado. Tandas de 1 min 32 s a 2 min 2 s.
- **La sonda**: de 20 a 25 parones por tanda al arrancar los procesos, salvo la tanda 10 (32); el más largo, 5,8 s
  en esa tanda, sin efecto. Ninguno de más de 6 s (el síntoma del fallo de T-07).
- **Condiciones**: ninguna otra sesión de este proyecto abierta; una de otro proyecto, en reposo.
- **Conclusión**: H4 sigue sin reproducirse (40 de 40 entre los dos sellos). La causa sigue sin demostrar.
