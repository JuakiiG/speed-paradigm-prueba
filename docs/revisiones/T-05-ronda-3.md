# Revisión T-05 · ronda 3 · 2026-11-29
**Veredicto**: APROBADO (con un menor abierto: H5)
**Medido**: `npm run verify` → `LIMPIO` (23 ficheros, 194 pruebas; medido por Testing al inicio, después de las mutaciones y al final) · Supabase local: en marcha (las pruebas de `tests/db/` pasan)

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H5 | UX-02 | m | Reabierto. La decisión escrita del orquestador («no enseñar nada antes de decidir el acceso») no se cumple en `/login`. Medido por HTTP con `next dev` (puerto 4100, Supabase local): `GET /login` **sin sesión** → 200 con «Cargando…» en la shell inicial (2 apariciones) y el formulario después. `GET /login` **con sesión** → 200 (no 307), con «Cargando…» en la shell, `<meta http-equiv="refresh" content="1;url=/">` y `NEXT_REDIRECT;replace;/;307` dentro del stream. Retirando temporalmente `src/app/login/loading.tsx` (copia previa, restaurado con `cmp`): con sesión → **307** `location: /`; sin sesión → 200 con el formulario y sin «Cargando…». Es decir, el `loading.tsx` del login es lo que pinta el estado antes de decidir el acceso y lo que convierte la redirección en una redirección en stream. El comentario de `src/app/login/page.tsx:7` («una redirección real, no una en stream») es inexacto con el fichero presente. | Que un visitante con sesión que abre `/login` reciba la redirección real a `/` (307), y que `/login` sin sesión no muestre el estado de carga antes de decidir el acceso. Para cumplirlo basta retirar `src/app/login/loading.tsx` y su prueba (`tests/unit/loading.test.tsx`), que la medición deja como código que causa el problema; o, si el orquestador prefiere conservarlo, decidir y escribir qué se muestra antes del acceso y corregir el comentario de `login/page.tsx`. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (SEG-03, B) | Cerrado (ronda 2) | Sin cambios en esta ronda; `tests/unit/login-input.test.ts` y `tests/db/flujos-acceso.test.ts` en verde en el verify. |
| H2 (COD-05, M) | Cerrado (ronda 2) | `git grep -n catch -- src` → 0. Sin cambios en esta ronda salvo `await connection()` (ver «Aviso de prerender»). |
| H3 (TST-01, M) | **Cerrado** | Repetidas las mutaciones de la ronda 2 y las de esta ronda, todas restauradas con `cmp`. **I3** (quitar `redirect("/login")` en `src/app/(panel)/layout.tsx:15` y en `src/app/(panel)/page.tsx:16`, y `redirect("/")` en `src/app/login/page.tsx:12`) → `tests/unit/envoltorios-acceso.test.ts` `3 failed \| 5 passed (8)`. **I4** (quitar `redirect("/login")` en `src/app/(panel)/actions.ts:38`) → `tests/unit/envoltorio-salir.test.ts` `1 failed \| 1 passed (2)`. **E3** (quitar la rama `if (!shop.ok)` de `resolvePanelAccess`, `src/lib/data/access.ts:26`) → `tests/db/acceso-tienda-ilegible.test.ts` `1 failed \| 1 passed (2)`. Límite declarado y aceptado por el orquestador: los dobles de `redirect` comprueban que el envoltorio obedece a la decisión, no el `redirect` real de Next; el real se ha medido por HTTP (ver H5 y «Medido»). |
| H4 (TST-01, M) | Cerrado (ronda 2) | Sin cambios. |
| H5 (UX-02, m) | **Reabierto**, ver arriba | `loading.tsx` del panel retirado (ver «Juicio» más abajo); `loading.tsx` del login conservado y causante del problema medido. |
| H6 (criterio 6, m) | Cerrado (ronda 2) | Sin cambios. |

## Juicio sobre los cuatro puntos del orquestador
**(1) Retirada del `loading.tsx` del panel y de su caso en `tests/unit/loading.test.tsx`, frente a TST-02 y a la decisión escrita de H5.** TST-02 no se incumple: no se quita ninguna aserción sobre un comportamiento que siga existiendo; el caso se borra con el fichero que prueba. La decisión escrita sí se cumple en lo medido: con sesión, `GET /` (sin tienda) → 200 con «Crea tu tienda» y **sin** «Cargando…» en el HTML inicial. Lo que no he medido es si aparece durante una navegación en cliente (solo con navegador; ver «No probado»). Como el `loading.tsx` del login sí se pintaba en la carga inicial, la comparación confirma que el mecanismo puede pintar y que en el panel no lo hace.

**(2) `/login` sin sesión y el «307 en otra sonda».** `GET /login` sin sesión devuelve **200** con el formulario, en dos peticiones seguidas; **no** devuelve 307. El 307 aparece solo con sesión y sin `loading.tsx` (medido: `location: /`). Con el fichero presente, la respuesta con sesión es 200 más redirección en stream (ver H5). `GET /` sin sesión sí devuelve 307 con `location: /login`.

**(3) `connection()` en los dos clientes.** No cambia la tabla de rutas del build: `┌ ƒ /`, `├ ○ /_not-found`, `└ ◐ /login`, igual que en la ronda 2. `/login` sigue siendo Partial Prerender y su shell estática incluye el «Cargando…» (medido en el HTML inicial). En el registro de `next dev` no aparece `Date.now`, `TypeError`, `Error:` ni `⨯` durante las peticiones medidas (sin sesión, con sesión sin tienda y con sesión en `/login`). Lo que sí hace `connection()` es marcar el momento de la petición antes de cualquier llamada a Auth, que es la causa del aviso de prerender. No hay prueba automatizada de ello: Vitest no ejecuta el prerender.

**(4) DOM oculto tras «Salir».** No reproducido. Con Chrome (`next dev` en el puerto 4100), usuario de prueba sin tienda: entrada por el formulario → `/` con «Crea tu tienda»; «Salir» → `/login`. Tras 2,5 s, el DOM de `/login` no contiene «Crea tu tienda», «Nombre de tu tienda» ni «Salir», ni visibles ni ocultos (`documentElement.innerHTML`: ninguna de las tres cadenas; ningún `[hidden]`, `[inert]` ni `aria-hidden` con texto). Lo medí una vez, tras una navegación en cliente; el caso del orquestador puede depender del orden de navegación. Lo dejo como no reproducido, no como cerrado.

**Adicional: `TypeError ... (reading 'name')` en `src/app/(panel)/page.tsx:33`.** No reproducido en esta ronda. Sin sesión, con sesión sin tienda y con sesión en `/login`, el registro del servidor no tiene ninguna línea de error. El acceso a `access.shop.name` solo ocurre con `destination === "panel"`, y en la medición no llegué a ese caso con datos reales (ningún usuario de prueba tiene tienda).

## Intentos de rotura que no encontraron nada
- **Mutaciones detectadas**: I3, I4 y E3 (tabla de H3). Los cinco ficheros tocados quedaron idénticos a su original (`cmp`).
- **Sin sesión, `/`**: 307 con `location: /login` (medido).
- **Sin sesión, `/login`**: 200 con formulario; sin «Cargando…» si se retira el fichero, con «Cargando…» si está (medido).
- **Con sesión sin tienda, `/`**: 200 con «Crea tu tienda» y el formulario (medido). No aparece el nombre de ninguna otra tienda.
- **Registro del servidor** de las peticiones medidas: 0 `Date.now`, 0 `TypeError`, 0 `Error:`, 0 `⨯`.
- **Secretos**: no se han vuelto a medir en esta ronda (los hizo el orquestador y los medí en la ronda 2, sin cambios en el historial desde entonces; no he vuelto a abrir ningún fichero de secretos).
- **Prueba nueva de `connection()`**: no existe; no es automatizable en Vitest (ver punto 3).

## Observaciones (no son hallazgos)
- El comentario de `src/app/login/page.tsx:7` dice «una redirección real, no en stream»; con el `loading.tsx` presente no se cumple (ver H5).
- `src/app/(panel)/actions.ts:33-38`: el resultado tipado de `signOutSession` se convierte en `throw` (ya anotado en la ronda 2).
- `tests/unit/loading.test.tsx` solo prueba el texto de `login/loading.tsx`. Si el orquestador retira ese fichero (H5), el fichero de prueba se va con él.

## No probado
- **Navegador**: credenciales erróneas, alta de tienda, teclado, foco visible; la ruta de sesión que usa un formulario con error no la he recorrido. El overlay «Blocking Route» de Next no lo he visto en pantalla; solo el registro del servidor.
- **Navegación en cliente con `loading.tsx` del panel**: si aparece al navegar entre secciones (no medido).
- **Redirección real de Next dentro de los tests**: los envoltorios se prueban con dobles; el comportamiento real se ha medido por HTTP solo en `/`, `/login` con y sin sesión.
- **Modo producción** (`next build` + `next start`): no levanté servidor de producción; el build sí está dentro de `npm run verify`.
- **Clientes de cookies**: el de solo lectura y el de acción no se han probado con cookies reales más allá de la medición HTTP con una cookie de sesión de prueba.
- **`.env.example`**: no leído (regla de permisos). Los nombres de variables no están verificados contra él.
- **Rojo de la entrega de la ronda 3**: leído, no re-medido.

## Medido por Testing (sin copiar de Develop)
- `npm run verify` al inicio, tras las mutaciones y al final: `LIMPIO`, `Test Files 23 passed (23)`, `Tests 194 passed (194)`. Tabla de rutas: `┌ ƒ /`, `├ ○ /_not-found`, `└ ◐ /login`.
- Mutaciones I3, I4 y E3, cada una restaurada desde su copia y comprobada con `cmp`; retirada temporal de `src/app/login/loading.tsx`, restaurada con `cmp`.
- `next dev` en el puerto 4100 con las variables inyectadas por un script que no las imprime; peticiones HTTP medidas (login sin/con sesión, `/` sin/con sesión, `/login`); registro del servidor. Servidor detenido después; puerto 4100 sin escucha.
- Usuarios de prueba locales creados para la medición (uno con sesión por cookie, uno para el navegador), sin imprimir tokens.
- Navegador (Chrome): un inicio de sesión por formulario, «Salir» y lectura del DOM de `/login`.
