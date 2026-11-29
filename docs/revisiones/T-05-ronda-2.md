# Revisión T-05 · ronda 2 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (20 ficheros, 183 pruebas; medido por Testing antes y después de las mutaciones) · Supabase local: en marcha (las pruebas de `tests/db/` pasan)

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H3 | TST-01 | M | Reabierto (ronda 1, H3). La decisión de acceso ya está probada: `panelDestination` sin rama de tienda ilegible (`src/lib/domain/access.ts:9`) → `tests/unit/access.test.ts` 1 fallo; `resolvePanelAccess` sin el control de sesión (`src/lib/data/access.ts:17`) → `tests/db/flujos-acceso.test.ts` 1 fallo. Pero las líneas que cumplen la decisión no tienen prueba: **I2**, quitar `redirect("/login")` en `src/app/(panel)/layout.tsx:15` y `src/app/(panel)/page.tsx:16`, y `redirect("/")` en `src/app/login/page.tsx:12` → `npx vitest run tests/unit tests/db/flujos-acceso.test.ts --project unit --project db` → `Tests 81 passed (81)`. Y **E2**, quitar la rama `if (!shop.ok)` de `resolvePanelAccess` (`src/lib/data/access.ts:23`) → `tests/db/flujos-acceso.test.ts` `13 passed (13)`: la tienda ilegible nunca se prueba. Con I2 aplicado, un visitante sin sesión vería el formulario «Crea tu tienda» (criterio 3: sin sesión → redirección a `/login`), y nada lo detecta. | Que una prueba automatizada falle si se quitan las tres redirecciones de los envoltorios o la rama de tienda ilegible. El entorno de Next queda fuera del diseño (aclaración del orquestador), así que la otra salida es una decisión escrita de la persona que acepte que estas líneas se verifican a mano (excepción a TST-01). Hasta una de las dos, H3 no está cerrado. Testing no rebaja TST-01. |
| H5 | UX-02 | m | Reabierto parcialmente. Existen `src/app/login/loading.tsx` y `src/app/(panel)/loading.tsx`, pero `tests/unit/loading.test.tsx` solo comprueba que el componente pinta «Cargando…». La guía instalada (`node_modules/next/dist/docs/01-app/02-guides/building.md`, sección «A blocking product page», líneas ~366-425) dice que en una ruta con `instant = false` no hay fallback durante la navegación: la página anterior sigue visible hasta que la nueva está lista, y por eso se retira el `loading`. Las páginas de login y panel llevan `instant = false`. No he podido comprobarlo en navegador. | Que la navegación al panel y al login muestre un estado de carga visible, comprobado en navegador; o, si el diseño lo impide, una decisión escrita del orquestador sobre qué se muestra en su lugar. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (SEG-03, B) | **Cerrado** | `src/lib/domain/login-input.ts:8-38` valida en servidor: correo (vacío, formato, 254 caracteres), contraseña (vacía, 72 bytes en UTF-8). `src/lib/data/auth.ts:13-16` llama a Auth solo si pasa. Mutación D2 (`if (email.length === 0)` anulado) → `tests/unit/login-input.test.ts` `6 failed \| 11 passed (17)`. Mutación D3 (`if (!checked.ok)` anulado en `auth.ts:14`) → `tests/db/flujos-acceso.test.ts` `3 failed \| 10 passed (13)`. Pruebas con usuarios reales: 13/13 en verde en dos ejecuciones aisladas. |
| H2 (COD-05, M) | **Cerrado** | No queda ningún `catch` en `src/` (`git grep -n catch -- src`: 0 coincidencias; búsqueda en ficheros no versionados: 0). `src/lib/supabase/server.ts`: `createReadOnlySupabaseClient` (sin `setAll`, para páginas y layouts) y `createActionSupabaseClient` (con `setAll` sin `catch`, para Server Actions). La documentación instalada de `@supabase/ssr` (`node_modules/@supabase/ssr/dist/main/createServerClient.d.ts`, líneas ~30-45) permite omitir `setAll` en páginas; el proxy refresca antes. Medido: solo la ausencia de `catch` y el reparto de clientes; el comportamiento de las cookies en un servidor real no está probado (ver «No probado»). |
| H3 (TST-01, M) | **Abierto**: ver arriba | La decisión está probada; los envoltorios y la rama de tienda ilegible, no. |
| H4 (TST-01, M) | **Cerrado** | `signInWithForm`, `signOutSession` (tras cerrar, `getSession` devuelve null) y `createShopFromForm` (nombre vacío y de 121 caracteres → error de campo y nada creado; válido → tienda con nombre recortado; segunda tienda → «Ya perteneces a una tienda»; sin sesión → «Inicia sesión para continuar») tienen pruebas con usuarios reales en `tests/db/flujos-acceso.test.ts`. La lógica de la acción es ahora un envoltorio de tres líneas. La redirección a `/login` tras «Salir» es del envoltorio y no tiene prueba (ver H3). |
| H5 (UX-02, m) | **Abierto**: ver arriba | Ficheros creados y con prueba de texto; efecto en navegación no demostrado y la guía instalada indica lo contrario para rutas bloqueantes. |
| H6 (T-05 criterio 6, m) | **Cerrado** | `src/lib/domain/data-errors.ts:29-34`: 23505 → «Ya perteneces a una tienda» en `create-shop`; «Ya existe un producto con ese SKU» solo en `product`; genérico en `other`. Corregido el criterio 6 en `docs/tareas.md`, como pidió el orquestador. Pruebas: `tests/unit/data-errors.test.ts` en verde dentro del `npm run verify` de esta ronda (no aíslo su recuento). |

## Juicio sobre (a) y (b) del mensaje del orquestador
**(a) Las redirecciones de los envoltorios.** No están cerradas. Lo que cumple la regla (sin sesión → `/login`; con sesión en `/login` → panel; sin tienda → alta; tienda ilegible → aviso) está en funciones puras y pruebas con usuarios reales: esa parte sí. Lo que falta es que el envoltorio obedezca esa regla, y I2 demuestra que hoy nada lo comprueba. Es un M de TST-01 porque el criterio 3 pide esa redirección. No lo rebajo a menor: la alternativa honesta es que la persona la acepte por escrito como verificación manual, no que Testing la dé por buena. Hasta entonces, H3 queda abierto. El impacto de seguridad de I2 es bajo (la consulta de tienda devuelve null sin sesión y la acción de alta exige sesión), pero el criterio sigue sin prueba.

**(b) Cambio de argumento en una prueba existente (`23505`).** No es debilitar la prueba bajo TST-02. Comparado con la ronda 1, la aserción esperada («Ya existe un producto con ese SKU») no cambia; solo cambia el contexto de `other` a `product`, que es lo que pide la letra corregida del criterio 6. Además se añade un caso nuevo (`23505` en `other` → genérico), y no hay `skip`, `only` ni `todo` en `tests/` (`git grep`: 0). TST-02 se cumple.

## Intentos de rotura que no encontraron nada
- **Mutaciones detectadas en el código nuevo** (cada una restaurada desde copia y comprobada con `cmp`): D2 (correo vacío), D3 (validación previa a Auth), A2 (control de sesión en `resolvePanelAccess`), C2 (rama de tienda ilegible en `panelDestination`).
- **Sin sesión**: `resolvePanelAccess` con cliente anónimo → `{ destination: "login" }`; `resolveLoginAccess` → `form` (pruebas pasan).
- **Dos tiendas**: el usuario de cada una ve la suya y nunca la ajena (en la ronda 1, `data-sesion-tienda.test.ts`; sigue en verde).
- **Entradas hostiles**: correo sin arroba, con espacios, de 254+ caracteres; contraseña de 73 bytes y de 37 «ñ» (74 bytes); valores no textuales (`42`, `null`, arrays, objetos): todos refusados antes de Auth.
- **Secretos**: en el historial, 0 cadenas `sb_secret_` o `sb_publishable_` de 12 o más caracteres, 0 JWT (medido por Testing, `git log -p --all`). Coinciden con la medición del orquestador. Las 2 coincidencias del patrón de URL con credenciales las atribuye el orquestador a `testing.md` y `T-02-ronda-1.md`; no abro esas líneas, solo cuento.
- **COD-02**: sin `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable` en `src/` ni `tests/`.
- **TST-05**: ningún `service_role` en código de `tests/` (solo en comentarios de la ronda 1).
- **REP-02**: `package.json` sin cambios desde la ronda 1 (3 devDependencies: `@testing-library/dom`, `@testing-library/react`, `jsdom`).
- **TST-04**: `tests/db/flujos-acceso.test.ts` ejecutado solo, dos veces: 13/13 y 13/13.
- **Oráculo**: `npm run verify` antes de las mutaciones y al final: `LIMPIO` en ambas.

## Observaciones (no son hallazgos de T-05)
- `signOut` (`src/app/(panel)/actions.ts:33-38`): el resultado tipado de `signOutSession` se convierte en un `throw`, que llega a `error.tsx`. El texto que ve el usuario es el genérico; no se filtra nada. Lo anoto por COD-05, no como hallazgo.
- `createReadOnlySupabaseClient` sin `setAll`: si `@supabase/ssr` necesita escribir cookies en una página, emite un aviso en lugar de fallar (según la documentación instalada). Con el proxy delante, no se ha visto el caso. No medido.
- Decisiones para el orquestador, sin hallazgo: el límite de 72 bytes en la contraseña (bcrypt) impide entrar con cuentas creadas fuera de la app con contraseñas más largas; el límite de 254 caracteres en el correo es el habitual.
- `tests/unit/loading.test.tsx` prueba un texto constante; es poco, pero no engaña.

## No probado
- **Server Actions por HTTP** (login correcto → panel, alta de tienda, «Salir»): no probado por mí. El orquestador hizo solo `GET /` → 307 a `/login` y `GET /login` → formulario, por HTTP; no repetí esa medida ni levanté ningún servidor.
- **Navegador** (no disponible en esta ronda): recorrido completo de la ronda 1, teclado, foco visible, y efecto real de `loading.tsx` (H5).
- **Cookies reales**: `createReadOnlySupabaseClient` y `createActionSupabaseClient` solo verificados por lectura de código y documentación; las pruebas usan clientes sin cookies.
- **Rama de tienda ilegible con error real de la base**: no se puede provocar en las pruebas; solo la lógica pura está probada (E2).
- **Redirección tras «Salir»** (`src/app/(panel)/actions.ts:38`): sin prueba (ver H3).
- **Sesión caducada**, dos usuarios a la vez en pantalla, cobertura en %: no probado.
- **`.env.example`**: no leído (regla de permisos). Los nombres de variables no están verificados contra él.
- **Rojo de Develop** de la ronda 2: leído, no re-medido.

## Medido por Testing (sin copiar de Develop)
- `npm run verify` dos veces: `LIMPIO`, `Test Files 20 passed (20)`, `Tests 183 passed (183)`.
- Mutaciones D2, D3, A2, C2, E2 e I2 sobre el código nuevo, cada una restaurada desde su copia y comprobada con `cmp`: los siete ficheros tocados son idénticos a su original al final.
- `tests/db/flujos-acceso.test.ts` aislado, dos veces tras las mutaciones: 13/13 ambas.
- Búsquedas y recuentos: `catch` en `src/`, `any`, `as` y directivas de lint, `skip/only/todo`, `service_role` en `tests/`, historial (claves, JWT, URL con credenciales), y `package.json`.
