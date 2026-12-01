# Reservas y stock

App de gestión para tiendas pequeñas: productos con stock, reservas que apartan unidades para un cliente y pasan a
pedido, y aviso de stock bajo. Cada usuario pertenece a una tienda y solo ve los datos de su tienda.

Está construida por un **equipo de tres agentes de Claude Code** (orquestador, Develop y Testing). El bucle de
revisión entre ellos queda escrito en este repositorio: cada ronda de Testing es un fichero en
[`docs/revisiones/`](docs/revisiones/).

- **Producción**: <https://speed-paradigm-prueba.vercel.app> (desplegada el 1 de diciembre de 2026 desde `main`;
  funciones de Vercel en Dublín, `dub1`, junto a la base de Supabase en `eu-west-1`, Irlanda).
- **Usuarios de prueba**: dos, de dos tiendas distintas (para ver el aislamiento). Las credenciales van en el
  formulario de entrega, no en el repositorio.
- **Pila**: Next.js 16 (App Router, Server Components y Server Actions) · TypeScript estricto · Supabase (Postgres,
  Auth y RLS) · Vitest · Vercel.

## Revisión en 5 minutos

1. **Abre la app** en <https://speed-paradigm-prueba.vercel.app> con el **usuario A**: su tienda tiene datos de
   ejemplo (un producto con stock bajo y un pedido). Reserva, confirma o cancela lo que quieras.
2. **Entra con el usuario B**, de otra tienda, que empieza vacía: no ve nada de lo de A. Eso es RLS en la base, no
   un filtro de la interfaz.
3. **El bucle de agentes**: [`CLAUDE.md`](CLAUDE.md) (orquestador), [`develop.md`](.claude/agents/develop.md) y
   [`testing.md`](.claude/agents/testing.md) (las DIRECTRICES). Un ciclo corto completo: T-02,
   [ronda 1 · RECHAZADO](docs/revisiones/T-02-ronda-1.md) → [ronda 2 · APROBADO](docs/revisiones/T-02-ronda-2.md).
   En total, 33 informes de Testing, 22 de ellos rechazos.
4. **Tres tareas aparecen «sin aprobar»** en el historial (T-03, T-04 y T-07): agotaron las 4 rondas. Como manda
   `CLAUDE.md` (paso 6), el orquestador paró y escaló a la persona, que decidió cerrarlas así en lugar de rebajar
   una directriz. Lo pendiente se resolvió en tareas posteriores (T-03b, T-08) o está en
   [Límites conocidos](#límites-conocidos).
5. **Antes de entregar**, `npm run verify` (tipos, lint, 451 pruebas y build) dio `LIMPIO` 20 veces seguidas sobre
   el código final; lo medido en producción está en [Límites conocidos](#límites-conocidos).

## Qué hace

| Pantalla | Qué permite |
|---|---|
| `/login` | Iniciar sesión. No hay registro público: las cuentas se crean en Supabase |
| `/` | Alta de la tienda la primera vez; después, el panel |
| `/productos` | Listado con stock físico, reservado y disponible; alta, ajuste y aviso de stock bajo |
| `/reservas` | Apartar stock para un cliente, y confirmar (pasa a pedido) o cancelar lo pendiente; lo caducado se libera al consultar |
| `/pedidos` | Reservas confirmadas, con su fecha |

Los formularios funcionan también **sin JavaScript**: el aviso de un error llega en el HTML de la respuesta (T-08).

Las garantías que importan viven **en la base de datos**, no en la app:

| Requisito | Cómo se cumple | Dónde se prueba |
|---|---|---|
| **R1** · Reserva atómica: nunca se aparta más de lo disponible, tampoco con dos peticiones a la vez | Una función SQL comprueba y descuenta en una sola sentencia (`update … where disponible >= cantidad`) | `tests/db/reservas.test.ts` (reservas simultáneas con `Promise.all`) |
| **R2** · Idempotencia: la misma reserva repetida se registra una vez | `unique (shop_id, idempotency_key)`; la función devuelve la reserva original | `tests/db/reservas.test.ts`; desde la capa de datos, `tests/db/reservas-datos.test.ts` (la misma clave dos veces, en serie y a la vez); el formulario reenvía la misma clave tras un error de campo o un fallo de resultado desconocido (`tests/unit/reserve-form.test.tsx`) |
| **R3** · Aislamiento por tienda | RLS en todas las tablas; funciones `security definer` con `search_path` vacío y comprobación de tienda | `tests/db/isolation.test.ts`, con **dos usuarios de dos tiendas** |
| **R4** · Producción pública | Vercel, sin protección de despliegue en producción; el registro público está desactivado también en Supabase Auth | Comprobado el 1/12/2026 en una ventana privada: carga sin el login de Vercel y el usuario de prueba entra |
| **R5** · Los tres agentes y un ciclo real de revisión | Esta página y `docs/revisiones/` | Tabla de abajo |

## El equipo de agentes

| Agente | Fichero | Qué hace | Qué no hace nunca |
|---|---|---|---|
| **Orquestador** | [`CLAUDE.md`](CLAUDE.md) | Parte el problema en tareas con criterios verificables, reparte, arbitra y hace el commit | Programar funcionalidades; aprobar sin informe de Testing |
| **Develop** | [`.claude/agents/develop.md`](.claude/agents/develop.md) | Implementa una tarea con la prueba primero (la ve fallar) y entrega evidencia | Revisarse a sí mismo |
| **Testing** | [`.claude/agents/testing.md`](.claude/agents/testing.md) | Mide la entrega contra sus **DIRECTRICES**, intenta romperla y devuelve APROBADO o RECHAZADO | Corregir código; aprobar lo que no ha medido él |

El ciclo de una tarea:

```
 Orquestador ──(tarea T-nn + criterios)──▶ Develop ──(entrega: diff + evidencia)──▶ Testing
      ▲                                       ▲                                       │
      │                                       └──── RECHAZADO: hallazgos con id ◀──────┤
      └──────────────── APROBADO + informe en docs/revisiones/ ◀──────────────────────┘
```

- Las **DIRECTRICES** son 30, numeradas y con su forma de comprobarse: seguridad (`SEG`), datos (`DAT`), pruebas
  (`TST`), código (`COD`), interfaz (`UX`), repositorio (`REP`) y despliegue (`DEP`). Un hallazgo bloqueante o mayor
  rechaza la entrega.
- **Testing no se fía de la entrega**: ejecuta él los comandos, hace pruebas de mutación en un worktree temporal y
  solo escribe en `docs/revisiones/`. Los informes no se reescriben: una ronda nueva es un fichero nuevo.
- **Límite de 4 rondas** por tarea. Si no se aprueba, el orquestador para y escala a la persona; no desempata
  rebajando una directriz.
- **El oráculo** es `npm run verify`: tipos, lint, pruebas y `next build`. Termina en `LIMPIO` o `NO LIMPIO`.
- Develop y Testing usan `model: inherit` (el mismo modelo que el orquestador). La independencia de Testing no viene
  de usar otro modelo, sino de que arranca con un contexto nuevo, no recibe la opinión del orquestador y mide por su
  cuenta.

## Dónde se ve el bucle

Las tareas y sus criterios están en [`docs/tareas.md`](docs/tareas.md). Cada fila es una tarea, con sus rondas tal
como salieron, también las que no se aprobaron:

| Tarea | Rondas de Testing | Resultado | Commit |
|---|---|---|---|
| T-00 · Oráculo, Vitest y Supabase local | [1](docs/revisiones/T-00-ronda-1.md) RECHAZADO → [2](docs/revisiones/T-00-ronda-2.md) APROBADO | Aprobada | `cf1774f` |
| T-02 · Tiendas y productos con RLS | [1](docs/revisiones/T-02-ronda-1.md) RECHAZADO → [2](docs/revisiones/T-02-ronda-2.md) APROBADO | Aprobada | `2ef8db2` |
| T-03 · Reserva atómica e idempotente | [1](docs/revisiones/T-03-ronda-1.md) · [2](docs/revisiones/T-03-ronda-2.md) · [3](docs/revisiones/T-03-ronda-3.md) · [4](docs/revisiones/T-03-ronda-4.md), todas RECHAZADO | **No aprobada**: se agotaron las 4 rondas | `0dc7cce` |
| T-03b · Reserva con parámetros tipados | [1](docs/revisiones/T-03b-ronda-1.md) APROBADO | Aprobada | `652b173` |
| T-04 · Confirmar, cancelar y caducar | [1](docs/revisiones/T-04-ronda-1.md) · [2](docs/revisiones/T-04-ronda-2.md) · [3](docs/revisiones/T-04-ronda-3.md) · [4](docs/revisiones/T-04-ronda-4.md), todas RECHAZADO | **No aprobada**, por decisión de la persona | `4092880`, `366dd59` |
| T-05 · Acceso y tienda | [1](docs/revisiones/T-05-ronda-1.md) RECHAZADO → [2](docs/revisiones/T-05-ronda-2.md) RECHAZADO → [3](docs/revisiones/T-05-ronda-3.md) APROBADO | Aprobada | `ace6b18` |
| T-06 · Productos y stock bajo | [1](docs/revisiones/T-06-ronda-1.md) RECHAZADO → [2](docs/revisiones/T-06-ronda-2.md) RECHAZADO → [3](docs/revisiones/T-06-ronda-3.md) APROBADO | Aprobada | `bf218b3` |
| T-07 · Reservas y pedidos | [1](docs/revisiones/T-07-ronda-1.md) · [2](docs/revisiones/T-07-ronda-2.md) · [3](docs/revisiones/T-07-ronda-3.md) · [4](docs/revisiones/T-07-ronda-4.md), todas RECHAZADO | **No aprobada**: se agotaron las 4 rondas | `b067f2f` |
| T-08 · Avisos de validación también sin JavaScript | [1](docs/revisiones/T-08-ronda-1.md) RECHAZADO → [2](docs/revisiones/T-08-ronda-2.md) APROBADO | Aprobada | `e5d875b` |
| T-09 · La lista de pendientes se pone al día tras un rechazo | [1](docs/revisiones/T-09-ronda-1.md) APROBADO → [2](docs/revisiones/T-09-ronda-2.md) RECHAZADO → [3](docs/revisiones/T-09-ronda-3.md) APROBADO | Aprobada | `72d1faf` |
| T-10 · Cada aviso dice de qué habla y no sobrevive a otra acción | [1](docs/revisiones/T-10-ronda-1.md) APROBADO → [2](docs/revisiones/T-10-ronda-2.md) RECHAZADO → [3](docs/revisiones/T-10-ronda-3.md) RECHAZADO → [4](docs/revisiones/T-10-ronda-4.md) APROBADO | Aprobada | `a1d476d` |
| T-11 · «1 ud», no «1 uds» | [1](docs/revisiones/T-11-ronda-1.md) APROBADO | Aprobada | `3f3b50a` |

Tres tareas no se aprobaron, y se cuenta tal cual:

- **T-03**: Testing rechazó cuatro veces por lo mismo, cada vez una capa más abajo, hasta llegar a respuestas de
  PostgREST que la app nunca provoca. El problema no era el código sino el alcance de una directriz (`SEG-05`). El
  orquestador la acotó **antes** de la tarea siguiente y la reserva se rehízo más simple en T-03b, que se aprobó a
  la primera.
- **T-04**: las funciones se midieron en verde; lo que no se consiguió en 4 rondas fue una prueba de estrés que
  detecte siempre la falta del orden de bloqueo. La persona decidió no abrir una quinta ronda y dejarlo escrito
  como límite.
- **T-07**: las pantallas funcionan y se midieron por HTTP y en el navegador. Testing no la aprobó por dos cosas que
  no eran de esa tarea. Una: en modo producción, el aviso de un error no llegaba al HTML sin JavaScript; pasaba
  también en el login y en productos, **que se habían aprobado sin verlo**. Se aisló la causa (Cache Components) y
  se arregló en una tarea propia, T-08. La otra: una prueba que agotó su tiempo de forma intermitente; en el caso
  que se pudo medir con una sonda, todos los procesos del equipo se quedaron parados unos 6 segundos mientras otra
  tarea instalaba paquetes en el mismo disco (coincidencia medida, no causa demostrada). Ver «Límites conocidos».

Y una aprobada que volvió a abrirse, **T-09**: Testing la aprobó en la ronda 1 y el orquestador pidió una ronda más.
Al refrescar la pantalla tras un error, la entrega estrenaba la clave de idempotencia también cuando el fallo era de
resultado desconocido (un corte de red después de que la base ya guardó la reserva), y el reintento podía apartar el
stock dos veces. Ningún criterio lo pedía: era un hueco de la definición de la tarea. Se añadió el criterio, Testing
rechazó la ronda 2 porque la pieza nueva no tenía prueba que fallase al cambiarla (tres mutaciones sin detectar) y
aprobó la ronda 3.

Y otra, **T-10**, que el orquestador reabrió dos veces por sus propios huecos de definición. Testing aprobó la ronda
1; el orquestador, recorriéndola con el teclado, vio que al cerrar un aviso el foco caía en `<body>` y pidió que
fuese a otro sitio. La primera solución lo llevaba al primer botón «Confirmar», que el criterio permitía: un Enter de
más confirmaba una reserva sin querer, así que el orquestador corrigió el criterio (el foco va al encabezado, nunca a
un botón de acción) **antes** de pasarla a Testing. Testing rechazó las rondas 2 y 3 porque la prueba del foco no veía
la página real; en la ronda 4, en vez de añadir otra prueba, la sección se convirtió en un solo componente dueño de su
encabezado y de su foco, y se aprobó.

## Límites conocidos

- **Respuestas de PostgREST a peticiones fabricadas a mano**: si alguien llama a la API de Supabase con un valor que
  no convierte al tipo del parámetro (`1.5`, un uuid mal formado, un entero fuera de rango), responde PostgREST con
  su propio texto, antes de llegar a nuestras funciones. La app no lo provoca: valida en la Server Action antes de
  llamar.
- **Prueba de estrés de las liberaciones simultáneas** (T-04): con el código actual **pasa siempre** (no ha fallado
  en ninguna medición, tampoco en las 20 tandas finales). Su límite es otro: el interbloqueo se evita por diseño
  (las reservas se bloquean en orden de id), y si se quitara ese orden la prueba no siempre lo detectaría (entre 0 y
  7 de cada 10 ejecuciones, según la tanda). Es decir, vigila el defecto con poca sensibilidad, no es inestable.
- **Sin Cache Components**: se desactivó en T-08 porque, con él, la respuesta al envío nativo de un formulario no
  traía el aviso en el HTML. El coste es que todas las páginas con datos se generan en cada petición; para una app
  detrás de un inicio de sesión, donde nada es común a dos usuarios, es el comportamiento que se quería.
- **Sin JavaScript, medido por HTTP y no en un navegador**: el envío nativo se ha comprobado enviando el formulario
  como lo haría el navegador y leyendo el HTML de la respuesta, no desactivando JavaScript en un navegador real.
- **Una prueba agotó su tiempo de forma intermitente** (T-07): ver arriba. Sobre el código final (`3f3b50a`) el
  oráculo se ejecutó **20 veces seguidas** con el equipo sin otras cargas: 20 de 20 `LIMPIO`, 451 pruebas cada vez,
  ningún tiempo agotado (antes, lo mismo sobre `72d1faf`, con 420 pruebas). No se ha vuelto a reproducir, y la causa
  sigue sin demostrar.
- **La pantalla no se actualiza sola**: si otra sesión cambia una reserva, se ve al recargar o al actuar sobre ella
  (T-09). No hay tiempo real ni sondeo.
- **La clave de idempotencia vive en el formulario**: protege el doble envío y el reintento tras un fallo de
  resultado desconocido, pero si el usuario **recarga la página** después de ese fallo recibe una clave nueva. El
  fallo de resultado desconocido se ha probado sustituyendo la respuesta de la base en una prueba, no con un corte
  de red real.
- **Dos hallazgos menores de Testing sin tarea** (T-09, ronda 3): si un error con el código ausente (no vacío, que
  es el caso real y sí está cubierto) se tratase como rechazo, ninguna prueba lo detectaría; y dos códigos de
  rechazo que la validación de la app impide alcanzar no tienen prueba propia. Están en
  [`docs/tareas.md`](docs/tareas.md).
- **Sin registro público**: solo inicio de sesión; las cuentas se crean en Supabase. Está apuntado en
  [`docs/ideas.md`](docs/ideas.md).
- **La caducidad no usa tareas programadas**: una reserva vencida se libera cuando alguien consulta las reservas.
- **Sin integración continua todavía** (T-01, pendiente): el oráculo se ha ejecutado en local (Windows).
- **Medido en producción (1/12/2026)**: rutas protegidas redirigen a `/login` (307) sin sesión; recorrido con un
  usuario (alta de producto, reserva, rechazo por stock insuficiente, confirmación a pedido, aviso de stock bajo,
  salir) y con un segundo usuario de otra tienda, que no ve nada del primero; sin sesión, la API devuelve 0 filas en
  las cuatro tablas; un intento de registro por la API de Auth devuelve 422 (`signup_disabled`). R2 no se fuerza en
  producción: está cubierto por las pruebas.
- **Sin probar todavía**: el refresco real del token de sesión; que `POST /salir` rechace un envío desde otro
  origen detrás de Vercel; un repaso sistemático de teclado, foco visible y modo oscuro.

## Cómo ejecutarlo en local

Hace falta Node.js 24 y Docker (para Supabase local).

```bash
npm ci
npx supabase start            # Postgres, Auth y la API en local; aplica las migraciones
cp .env.example .env.local    # y rellena los dos valores con los que muestra `npx supabase status`
npm run dev                   # http://localhost:3000
npm run verify                # tipos + lint + pruebas + build → LIMPIO / NO LIMPIO
```

- Las variables son solo dos, y ninguna es secreta: `NEXT_PUBLIC_SUPABASE_URL` y
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. La clave `service_role` no se usa en la app ni en las pruebas.
- Las pruebas de `tests/db/` van contra Supabase local con usuarios reales de Auth, nunca contra producción.
- **Primer usuario en local**: la app no tiene registro, así que se crea en Supabase Studio
  (`http://localhost:54323` → Authentication → Add user). En local no hace falta confirmar el correo. Al entrar
  por primera vez, la app pide el nombre de la tienda. (El camino por Studio no se ha comprobado paso a paso: los
  usuarios de las pruebas se crean con la API de Auth local.)

## Estructura

```
CLAUDE.md                orquestador
.claude/agents/          develop.md y testing.md (con las DIRECTRICES)
docs/tareas.md           tareas T-nn, criterios y estado
docs/revisiones/         un informe de Testing por ronda (no se reescriben)
src/app/                 rutas (App Router)
src/lib/domain/          lógica pura: validación y reglas de stock
src/lib/data/            capa de acceso a datos: la única que habla con Supabase
src/proxy.ts             refresca la sesión y redirige pronto; no autoriza
supabase/migrations/     esquema, RLS y funciones SQL
tests/unit/ · tests/db/  dominio y formularios · RLS, concurrencia e idempotencia
```
