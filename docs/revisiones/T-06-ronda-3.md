# Revisión T-06 · ronda 3 · 2026-11-29
**Veredicto**: APROBADO (sin hallazgos B ni M; observaciones menores abajo)
**Medido**: `npm run verify` → `LIMPIO` (`Test Files 37 passed (37)`, `Tests 345 passed (345)`), medido por Testing sobre el árbol restaurado tras las mutaciones · Supabase local: en marcha · HTTP contra `next build` + `next start` en el puerto 4100 (parado al terminar) · Chrome con JavaScript contra ese mismo `next start` (pestaña cerrada).

## Hallazgos
Ninguno B ni M. Observaciones (menores, no bloquean):
- **O1 (m, UX-02, no probado)**: «Cargando…» al navegar entre secciones y foco/teclado siguen sin medir en navegador; se arrastran de la ronda 2 como no probados.
- **O2 (m, observación)**: el proxy redirige también un `POST` sin sesión (307 a `/login`, que conserva el método). Un formulario de una página abierta antes de caducar la sesión enviaría un POST de Server Action a `/login`. No medido: sin sesión no se puede obtener el formulario para reproducirlo.
- **O3 (m, observación)**: un `POST /login` con sesión válida también recibe 307 a `/` (el proxy decide antes de la acción). Es coherente con el criterio 8, pero no lo he medido por envío nativo.
- **O4 (m)**: la respuesta 404 del ajuste de B sobre el formulario de A repite en el payload el texto que B envió («Intruso»). Solo es eco de lo que B envió; no hay datos de A. Mi comprobación de la ronda 2 lo marcaba como fallo; lo considero aceptable (ver Ronda anterior).

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H3 (criterio 8 de T-06 y criterio 3 de T-05: redirección 200 en stream en `next start`, M) | **Cerrado** | `next build` + `next start` en 4100, medido por Testing: sin sesión → `GET /`, `/productos`, `/productos/nuevo`, `/reservas`, `/pedidos`, `/productos/<uuid>` → **307** a `/login` (los seis). `GET /login` sin sesión → 200, formulario, sin «Cargando». `GET /login` con sesión → **307** a `/` (sin `NEXT_REDIRECT` en el cuerpo). Sesión inválida en la cookie (`sb-127-auth-token=token-invalido`) → 307 a `/login` en `/productos` y en `/productos/nuevo`. `GET /salir` → 405. Con sesión: `/` 200 con la tienda, `/productos` 200; `/reservas` → 404 (T-07 aún no existe, esperado). Registro `next start`: 0 `⨯`. |
| H1 (envío nativo sin JavaScript, 500, M) | **Cerrado** (sin regresión) | Medido en `next start` con `medir-r2.py`: login erróneo → 200 con mensaje; alta con SKU repetido → 200 con mensaje de dominio; precio `-1` → 200 con error de campo; stock `abc` → 200 con error de campo; alta válida → 303 a `/productos`; ajuste válido → 303 a `/productos`; login correcto → 303 a `/`. Registro `next start`: 0 `⨯`. |
| H2 (TST-01, `formatPriceInput` sin prueba roja, M) | **Cerrado** (sin regresión) | Ronda 2, mutación propia: `"0,00"` → `product-format.test.ts` cae (3 fallos). Sigue vigente: `tests/unit/product-format.test.ts` en el verify. |

## Criterio 12 (cierre de sesión sin datos en el documento): sin regresión
- `next start`, HTTP nativo: `POST /salir` con `Origin` propio → 303 a `/login`; cookie `sb-127-auth-token` borrada (`Max-Age=0`); `GET /productos` sin cookie → 307 a `/login`; `GET /login` del documento nuevo sin tienda, producto, «Stock bajo» ni «Salir».
- `next start`, Chrome con JavaScript (pestaña propia, cerrada): `/productos` sin sesión → `/login`; contraseña errónea → «Correo o contraseña incorrectos»; login correcto → `/` con la tienda; «Salir» → `/login`; `document.documentElement.outerHTML`: `shopInDom: false`, `productInDom: false`, `stockBajo: false`, `salirInDom: false`; un elemento oculto (`div` vacío).

## Guarda de origen de `POST /salir`: sin regresión
- `next start`: `Origin` de otro sitio → 403 y sesión viva; sin `Origin` ni `Sec-Fetch-Site` → 403 y sesión viva; `Origin` propio con `X-Forwarded-Host` distinto → 403; `Origin` propio → 303 y cierre.
- Mutación de ronda 2 no repetida (sigue cubierta por `tests/unit/salir-origen.test.ts`).

## Intentos de rotura que no encontraron nada
- **Mutaciones de esta ronda, cada una restaurada desde copia y comprobada con `cmp`**:
  - M7: el proxy no redirige nunca (`if (action !== undefined) return response`) → `tests/unit/proxy-accion.test.ts` + `tests/unit/proxy.test.ts` → `Tests 6 failed | 20 passed (26)`.
  - M8: `/login` con sesión no redirige (`proxyAction` → `"continue"`) → `Tests 3 failed | 23 passed (26)`.
- **Desarrollo**: no se ha vuelto a medir (el cambio se verifica en producción, que es donde fallaba H3); la paridad dev/prod de las redirecciones se ha observado en el resultado de 307 en ambos modos según la entrega de Develop, no re-medido por mí en dev.
- **Proxy y data layer**: el proxy no decide acceso a datos; la prueba `tests/db/` sigue en verde en el verify final.
- **TST-02**: los ficheros de prueba nuevos (`proxy-accion.test.ts`, `proxy.test.ts`) no tienen `skip`, `only` ni `todo`; no se ha borrado ninguna aserción de la ronda anterior.

## No probado
- **Refresco real del token por el proxy** (access token caducado con refresh token válido): no provocado; `proxy.test.ts` usa un doble que escribe la cookie.
- **Teclado, foco visible, modo oscuro, «Cargando…» al navegar** (O1).
- **Guarda de origen en Vercel** (ronda 2, sigue sin probar).
- **O2 y O3** (envíos `POST` con sesión caducada o con sesión válida a `/login`, de forma nativa).
- **Atrás del navegador tras «Salir»** (caché del navegador).
