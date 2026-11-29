# Revisión T-06 · ronda 2 · 2026-11-29
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (`Test Files 35 passed (35)`, `Tests 319 passed (319)`), medido por Testing sobre el árbol restaurado tras las mutaciones · Supabase local: en marcha · HTTP contra `next dev` (puerto 4100) y contra `next build` + `next start` (puerto 4100), ambos parados · Chrome con JavaScript en `next dev`, pestaña cerrada.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H3 | Criterio 8 de T-06 (y criterio 3 de T-05) · UX-02 | M | Medido por Testing con `next build` + `next start` (producción local) sobre el árbol de la ronda 2. `GET /login` con sesión → **200**, sin cabecera `Location`, con `NEXT_REDIRECT` dentro de la respuesta (en desarrollo era 307). `GET /productos` sin sesión → **200** con `NEXT_REDIRECT`, sin `Location` (en desarrollo, 307 a `/login`). `GET /productos/nuevo`, `GET /`: mismo patrón. Sin sesión, `GET /login` sigue siendo 200 con el formulario y sin «Cargando…». Ningún dato del panel aparece en esas respuestas sin sesión (no comprobado en detalle más allá de «Salir», «Crea tu tienda» y la navegación ausentes). Registro `next start`: 0 `⨯`. | Que, con el build de producción, un visitante con sesión que abre `/login` reciba la redirección real (307) a `/`, y que las rutas del panel sin sesión respondan con la redirección real a `/login` (307), igual que en desarrollo. Hay que medirlo con `next start` (no basta con `next dev`) y dejar escrito en la entrega qué se cambió. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (UX-02, M): envío nativo sin JavaScript provoca 500 | **Cerrado** en desarrollo y en producción | Repetido por HTTP con formularios reales (campos `$ACTION_*`, `multipart/form-data`, cabecera `Origin`). Desarrollo: login con contraseña errónea → 200 con «Correo o contraseña incorrectos»; alta con SKU repetido → 200 con «Ya existe un producto con ese SKU»; alta con precio `-1` → 200 con error en el campo precio; ajuste con stock `abc` → 200 con error en el campo stock; alta válida → 303 a `/productos`; ajuste válido → 303 a `/productos`; login correcto → 303 a `/`. Producción: las mismas comprobaciones, con los mismos resultados. Registro `next dev`: 0 `⨯`; registro `next start`: 0 `⨯`. Ver también la excepción de la fila siguiente. |
| H2 (TST-01, M): `formatPriceInput` sin prueba vista fallar | **Cerrado** | Mutación propia: `formatPriceInput` devuelve `"0,00"` → `tests/unit/product-format.test.ts` → `Tests 3 failed | 1 passed (4)`. Restaurado y comprobado con `cmp`. La prueba roja de Develop se hizo con un stub (no con la función ausente), pero la mutación de Testing demuestra que la prueba detecta el fallo; se acepta. |

Nota sobre H1 (no es hallazgo): en mi medición, el usuario B que envía el formulario del producto de A recibe **404** (en desarrollo y en producción) y la respuesta contiene la palabra «Intruso» (el texto que envió B). El producto de A queda intacto. Mi comprobación exigía que la palabra no apareciera y la marqué como fallo; el motivo exacto por el que aparece en la respuesta no lo he aislado. No hay escritura ni redirección de éxito.

## Criterio 12 (cierre de sesión sin datos en el documento): medido
- **Por HTTP nativo, `next dev`**: `POST /salir` con `Origin` propio → **303** a `/login`; la respuesta borra la cookie `sb-127-auth-token` (`Max-Age=0`); `GET /login` sin cookie → 200 con el formulario y **sin** el nombre de la tienda, el del producto, «Stock bajo», «Salir» ni «Crea tu tienda»; `GET /` tras cerrar → 307 a `/login`.
- **Por HTTP nativo, `next start`**: mismos resultados (303, cookie borrada, `/login` limpio).
- **Chrome con JavaScript, `next dev`** (una pestaña propia, cerrada al terminar): login con contraseña errónea → «Correo o contraseña incorrectos»; login correcto → panel con «Todo en orden»; alta de tienda; alta válida (`/productos` con `12,50 €`); alta con precio `-1` → error en el campo precio con el valor conservado; alta con SKU repetido → «Ya existe un producto con ese SKU»; «Salir» → `/login`. En el documento de `/login` (`document.documentElement.innerHTML`, incluido lo oculto): **sin** la tienda, **sin** el producto, **sin** «Stock bajo», **sin** «Salir»; un único elemento oculto, un `div` vacío (`textLen=0`).
- Conclusión: **cumplido** en los tres caminos medidos (nativo en desarrollo y producción; JavaScript en desarrollo).

## Guarda de origen de `POST /salir`: medida
- Desarrollo, HTTP: `Origin` de otro sitio → 403 y la sesión sigue viva (`GET /` → 200); sin `Origin` ni `Sec-Fetch-Site` → 403 y la sesión sigue viva; `Origin` propio con `X-Forwarded-Host` distinto → 403; `Origin` propio → 303 y cierre de sesión.
- Producción, HTTP: los mismos cuatro casos, mismos resultados.
- Pruebas unitarias de la guarda: mutación propia (`isSameSiteRequest` devuelve `true`) → `tests/unit/salir-origen.test.ts` → `Tests 5 failed`; restaurado y `cmp` idéntico.

## Intentos de rotura que no encontraron nada
- **Mutaciones de esta ronda, cada una restaurada desde copia y comprobada con `cmp`**:
  - M4: el `src/lib/supabase/server.ts` de `HEAD` (con `cookies()` en el cliente de solo lectura) → `tests/unit/cliente-solo-lectura.test.ts` → `Tests 3 failed`.
  - M5: guarda de origen anulada → `tests/unit/salir-origen.test.ts` → `Tests 5 failed`; `tests/unit/envoltorio-salir.test.ts` pasa (su petición es del propio sitio, como debe).
  - M6: `formatPriceInput` → `"0,00"` → `tests/unit/product-format.test.ts` → `Tests 3 failed | 1 passed`.
- **Desarrollo: registro del servidor** de todo el recorrido (nativo y Chrome): 0 `⨯`, 0 `InvariantError`, 0 respuestas 500 en los envíos con error.
- **Producción, registro**: 0 `⨯` en todo el recorrido nativo.
- **DAT-01**: sin cambios de esquema en esta ronda (no se repite la consulta).
- **TST-02**: `tests/unit/envoltorio-salir.test.ts` frente a `HEAD`: las dos aserciones de la versión anterior (redirección a `/login` y cierre tras la sesión, y el fallo sin redirección) están en la nueva como 303 con `location: /login` y `signOutSession` llamado una vez, y 500 con el mensaje genérico sin `location`. Ninguna aserción eliminada ni relajada; la petición de prueba lleva ahora `origin` y `host` propios porque la ruta exige origen. Sin `skip`, `only` ni `todo` nuevos.
- **Pruebas nuevas**: `tests/unit/salir-documento.test.ts` comprueba el marcado del formulario (`action="/salir"`, `method="POST"`, sin `$ACTION`); `tests/unit/cliente-solo-lectura.test.ts` comprueba que el cliente no llama a `cookies()` y pasa las cookies de la cabecera. Son pruebas de comportamiento con dobles, no de texto de código.

## Juicio sobre los cuatro puntos de la coordinación
1. **`tests/unit/envoltorio-salir.test.ts`**: ha cambiado dos veces (de Server Action a ruta, y ahora con origen propio), pero sin debilitar ninguna aserción. Frente a TST-02: cumple (ver arriba).
2. **Cliente de solo lectura con `parseCookieHeader`**: es la función pública y no deprecada de `@supabase/ssr` (la deprecada es `parse`, según su `.d.ts`: `node_modules/@supabase/ssr/dist/main/utils/helpers.d.ts`). Devuelve todas las cookies de la cabecera, incluidas las troceadas, y el cliente las reensambla. El proxy (`src/proxy.ts`) refresca la sesión con `request.cookies.set` y `NextResponse.next({ request })`, de modo que la página recibe la cabecera refrescada. **Leído, no probado**: no he provocado un refresco real de token (requeriría un access token caducado con refresh token válido). La lectura y la medición normal (sesión válida) sí funcionan en desarrollo y producción.
3. **Guarda de origen detrás de un proxy**: `same-site.ts` compara `Origin` con `X-Forwarded-Host ?? Host`. Es la misma regla que aplica Next a las Server Actions (`node_modules/next/dist/docs/01-app/02-guides/data-security.md`, sección «Allowed origins»). Por tanto, un despliegue donde las Server Actions ya funcionan no rechaza el «Salir» legítimo por esta regla. **No probado en Vercel** (no hay despliegue en esta ronda).
4. **Producción**: medido, con el resultado de H3. Lo que funciona en `next start`: envíos nativos con error y sin error, criterio 12 por HTTP, guarda de origen. Lo que no: la redirección 307 de `/login` con sesión y de las rutas del panel sin sesión (H3). **Modo producción con JavaScript (navegador) no medido.**

## No probado
- **Refresco real del token de sesión** a través del proxy y la lectura de cookies refrescadas por `headers()` en la misma petición.
- **Guarda de origen en Vercel** (con `X-Forwarded-Host` real del proveedor).
- **Producción con navegador (JavaScript)**: no se ha recorrido.
- **Atrás del navegador tras «Salir»**: no comprobado si la página anterior vuelve desde la caché del navegador.
- **Teclado, foco visible, modo oscuro, indicador «Cargando…» al navegar**: sin medir (sin navegador visual en esta ronda).
- **Motivo exacto del texto «Intruso» en la respuesta 404 del usuario B** (ver nota en H1).
