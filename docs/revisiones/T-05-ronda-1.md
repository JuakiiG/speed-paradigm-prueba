# Revisión T-05 · ronda 1 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (16 ficheros, 144 pruebas; medido por Testing dos veces, antes y después de las mutaciones) · Supabase local: en marcha (las pruebas de `tests/db/` pasan)

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | SEG-03 | B | `src/app/login/actions.ts:14-22`: el login solo comprueba que correo y contraseña no estén vacíos. No hay formato de correo ni longitud máxima para ninguno de los dos antes de `signInWithPassword` (:25). Ninguna prueba cubre entradas límite del login (la mutación D de abajo lo confirma). | Que correo y contraseña se validen en el servidor con un esquema (tipo, formato del correo, longitud máxima razonable) antes de llamar a Auth, y que una prueba con los límites (vacío, solo espacios, correo sin arroba, longitud excesiva) falle si se quita esa validación. |
| H2 | COD-05 | M | `src/lib/supabase/server.ts:16-23`: el `catch` de `setAll` traga el error sin registrarlo. El comentario explica el caso esperado (un Server Component no puede escribir cookies), pero la directriz prohíbe un `catch` que se trague el error, y no distingue ese caso de otros fallos. | Que el `catch` ignore solo el caso esperado, distinguido por el propio error, y registre por código cualquier otro fallo (sin el texto del error). Si Develop sostiene que el caso es inherente a `@supabase/ssr`, no se rebaja la directriz: se lleva a la persona como discrepancia sobre COD-05. |
| H3 | TST-01 | M | Mutación I (quitar a la vez `redirect("/login")` en `src/app/(panel)/layout.tsx:16` y en `src/app/(panel)/page.tsx:16`): `npx vitest run tests/unit tests/db/data-sesion-tienda.test.ts` → `Tests 48 passed (48)`. Ninguna prueba del repositorio cubre la redirección de `/` sin sesión (criterio 3) ni la de `/login` con sesión (`src/app/login/page.tsx:12-14`, criterio 2). Solo se ha medido a mano. | Que una prueba automatizada falle si se quita la protección de `/` sin sesión y la redirección de `/login` con sesión. Si la comprobación no puede probarse como está, que la decisión de acceso se lleve a una función pura probada en `tests/unit/`. |
| H4 | TST-01 | M | Mutación D (`if (!email)` anulado en `src/app/login/actions.ts:14`): `npx vitest run tests/unit` → `Tests 42 passed (42)`. Ninguna prueba llama a `signIn`, `createShopAction` ni `signOut` (grep en `tests/`: 0 coincidencias). La validación por campo de la acción y el cierre de sesión no tienen prueba de comportamiento. | Que una prueba falle si se quita la validación de correo y contraseña vacíos en el login, y la validación del nombre por campo en el alta de tienda. El cierre de sesión necesita al menos una prueba del resultado (redirección a `/login`) o queda anotado como «no probado». |
| H5 | UX-02 | m | No hay `loading.tsx` en `src/app/(panel)/` ni en `src/app/login/` (listado de ficheros). Las páginas bloquean en el servidor (`export const instant = false`), así que al entrar, la navegación no muestra nada hasta que llega la página. El estado de envío de los botones sí existe. | Que la navegación del panel y del login muestre un estado de carga visible. |
| H6 | T-05 criterio 6 | m | `src/lib/domain/data-errors.ts:28-30`: el código 23505 se traduce según el contexto. En el contexto `other`, cualquier 23505 sale como «Ya existe un producto con ese SKU», también si el duplicado es de otra restricción. Hoy no hay ninguna ruta de ese contexto que dé 23505 distinto de SKU, así que es un riesgo latente (T-06 y T-07 lo heredan). Además, el criterio 6 dice «23505 de SKU» y no define el caso de tienda duplicada: es una desviación documentada que decide el orquestador. | Que el 23505 solo se traduzca como SKU cuando el duplicado es el SKU, y que la desviación del criterio 6 la confirme el orquestador. Testing no la rebaja: si el orquestador quiere la letra del criterio, el hallazgo pasa a M. |

## Ronda anterior
No aplica (ronda 1).

## Intentos de rotura que no encontraron nada
- **Mutaciones que sí detectan** (cada una restaurada desde copia y comprobada con `cmp`): A, invertir el 23505 por contexto → 2 fallos (`data-errors.test.ts`); B, quitar el control de sesión nula en `getSession` → 1 fallo (`data-sesion-tienda.test.ts`); C, quitar el límite de 120 caracteres → 2 fallos (`shop-name.test.ts`); G, invertir el código `invalid_credentials` → 2 fallos (`sign-in-errors.test.ts`); H, quitar `aria-describedby` del correo → 1 fallo (`login-form.test.tsx`).
- **Mutaciones que no detectan**: D (H4), E y F por separado (ambas redirecciones se cubren entre sí: la mutación conjunta I sí sobrevive, H3).
- **Sin sesión**: `getSession` y `getShop` con cliente anónimo devuelven `null` y `{ ok: true, value: null }` (prueba pasa, con control positivo de dos usuarios en la misma prueba).
- **Segunda tienda del mismo usuario**: «Ya perteneces a una tienda», y la primera tienda se conserva (prueba pasa).
- **Quitar la comprobación de sesión de `createShopAction`** (`actions.ts:14-17`): razonado, no mutado. La función SQL rechaza sin sesión con 42501, así que la protección de datos no depende de la acción; la acción solo ofrece una respuesta más clara.
- **Secretos en lo versionado**: no hay JWT en el historial de git (decodificado: 0 coincidencias). `service_role` aparece solo en comentarios de `tests/db/` y `supabase/config.jsonc`, todo prosa. Sin `sb_secret_` en el diff de T-05 (ver «No probado»).
- **COD-02**: sin `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable` ni `as` en el código de la app.
- **COD-04**: `@supabase/*` fuera de `src/lib/` solo en `src/proxy.ts` (previsto en `CLAUDE.md`) y en `tests/db/`. Los componentes de cliente solo importan tipos del dominio.
- **COD-03**: `export const instant = false` figura como configuración de segmento en la guía instalada (`node_modules/next/dist/docs/01-app/02-guides/building.md`). `proxy.ts` figura en `01-app/01-getting-started/16-proxy.md`.
- **TST-02**: ningún `skip`, `only` ni `todo` en `tests/`.
- **TST-04**: `tests/db/data-sesion-tienda.test.ts` ejecutado solo, dos veces seguidas: 6/6 en verde las dos.
- **Oráculo**: `npm run verify` dos veces (antes y después de las mutaciones): `LIMPIO` en ambas.

## Observaciones (no son hallazgos de T-05)
- **Historial de git, SEG-01**: el patrón `sb_secret_` aparece 11 veces en el historial (incluidas líneas de `.env.example` y de informes anteriores). No está en el diff de T-05. No pude leer `.env.example`: la lectura está bloqueada por una regla de permisos y no la he sorteado. Hay que confirmar que son marcadores vacíos; si contienen un valor real, es un B de SEG-01 que se quema y se rota.
- **Redirección en el stream**: según Develop, `GET /` sin sesión da 200 con `NEXT_REDIRECT;replace;/login;307` dentro del stream, no un 307 en la cabecera. Un navegador la sigue (lo ha visto el orquestador); un cliente sin JavaScript podría no hacerlo. No lo he medido yo.
- **`src/proxy.ts`**: sin prueba automatizada (el criterio 1 lo reconoce). El refresco de sesión no tiene prueba.
- **`src/app/error.tsx`** cubre solo el segmento raíz; no hay `global-error.tsx`.
- **Fuera de alcance**: productos, reservas y pedidos (T-06 y T-07). No hay hallazgos de ellos aquí.

## No probado
- **Server Actions por HTTP** (login correcto → panel, alta de tienda por formulario, «Salir»): no probado por mí. El orquestador lo vio en el navegador; Develop no lo pudo medir por HTTP.
- **Redirección sin sesión por HTTP** (código y cabecera): no medido por mí; solo leído en la entrega de Develop y visto en el navegador por el orquestador.
- **Navegador**: recorrido de teclado y foco visible, no probado (sin navegador).
- **Modo producción** (`next start` tras el build): no levanté ningún servidor. El build sí está dentro de `npm run verify` (LIMPIO).
- **Sesión caducada** y **dos usuarios a la vez en pantalla**: no probado.
- **Cobertura en %**: no medida. **Mutación de los tests de T-05 fuera de los nombrados**: no hecha.
- **Rojo de Develop** (las salidas de la entrega): leídas, no re-medidas (no se puede reproducir sin deshacer la implementación).
- **`.env.example`**: no leído (regla de permisos). Los nombres de variables de `src/lib/supabase/env.ts` no están verificados contra ese fichero.
- **Aviso sobre mi propia búsqueda**: una búsqueda de secretos con `grep -rl` sobre `supabase/` recorrió también `supabase/.temp/` (prohibido leer). Solo se imprimieron nombres de fichero y no se mostró ningún contenido. Desde ese momento busqué solo con `git grep`, que toca ficheros versionados.

## Medido por Testing (sin copiar de Develop)
- `npm run verify`: `LIMPIO`, `Test Files 16 passed (16)`, `Tests 144 passed (144)`, antes y después de las mutaciones.
- Mutaciones A, B, C, D, E, F, G, H e I: uno a uno, con restauración y `cmp` contra la copia; todos los ficheros mutados son idénticos a su original al final.
- `tests/db/data-sesion-tienda.test.ts` aislado, dos veces: 6/6.
- Búsquedas de secretos y de patrones prohibidos (con `git grep` y decodificación del `role` de los JWT del historial, que es 0).
