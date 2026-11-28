# Revisión T-03 · ronda 4 · 2026-11-28
**Veredicto**: RECHAZADO (1 hallazgo M: R4-1, resto de plataforma de PostgREST; decisión de excepción, si la hay, de la persona)
**Medido**: `npm run verify` → `LIMPIO` (exit 0; 9 ficheros / 124 pruebas) · Supabase local en marcha con las 6 migraciones del árbol (`db reset` desde cero exit 0) · `vitest --project db` tres veces seguidas: 8/8 ficheros, 123/123 pruebas en las tres · prueba más lenta medida: 4,34 s (límite 10 s).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| R4-1 | SEG-05 (resto de plataforma) | M | HTTP crudo con `Content-Type: application/x-www-form-urlencoded` y un byte `0xFF` en el cuerpo → **HTTP 500 `PGRSTX00`** con el texto del decodificador de PostgREST: «Cannot decode byte '\xff': Data.Text.Encoding: Invalid UTF-8 stream». Reproducido 4 veces con estado estable. **No es del RPC**: `POST /rest/v1/products` con el mismo cuerpo (usuario autenticado) → mismo 500. Ocurre antes de cualquier función y de cualquier política. Alcanzable: **solo con peticiones fabricadas**; la app usa `application/octet-stream` y supabase-js envía JSON, ninguno de los dos llega a ese decodificador. Probado con usuario autenticado; con anon no probado (el parseo es el mismo, previsiblemente igual). | Que ninguna petición, de ningún content-type, devuelva un 5xx ni texto interno del decodificador. Como es plataforma, la vía puede ser una barrera delante de PostgREST o una excepción escrita. La decisión la toma la persona. |
| R4-2 | SEG-05 (plataforma) | m | Otros content-types con bytes no UTF-8 o formato erróneo → **400 PGRST102** con mensaje del parser: `text/csv` → «parse error (Failed reading: satisfy) at "p_product_id":…» (repite parte del cuerpo del cliente); `application/json` y sin content-type → «Empty or invalid json»; `multipart/form-data`, `application/xml`, `application/x-ndjson`, `image/png` → «Content-Type not acceptable». Ningún 5xx ni texto de Postgres. Alcanzable: **solo con peticiones fabricadas**. | Mismo criterio que R4-1: un mensaje de parser interno no debe llegar al cliente. Grave menor porque es 400 y el texto no es de Postgres. |
| R4-3 | TST (aserción) | m | `tests/db/reservas-http.test.ts`, «límite conocido: form-urlencoded…»: fija el 500 `PGRSTX00` como resultado **esperado** y lo da por verde. Su comprobación de texto (`/postgres\|sqlstate\|22021\|byte sequence/i`) no detecta «Cannot decode», «Data.Text» ni «Invalid UTF-8». La prueba pasa mientras existe el fallo. | Que el caso figure como fallo conocido (no verde) o que la comprobación de texto cubra el decodificador. |
| R4-4 | SEG-03 (clave) | m | Clave con `\u0001` (carácter de control) → **200**, reserva creada. Alcanzable desde la app (un usuario puede pegar un carácter de control). La política de claves no excluye controles (el recorte solo cubre espacios). | Decisión de producto junto con T-02b (invisibles): aceptar o rechazar caracteres de control en la clave, escrito y probado. |
| R4-5 | Disponibilidad (plataforma) | m | Cuerpo de 20 MB (espacios y un JSON válido al final) → **200**. No hay límite de tamaño observado en el RPC. Alcanzable solo con peticiones fabricadas por un usuario autenticado. | Límite de tamaño en la plataforma o decisión escrita. |

## Ronda 3
| Hallazgo | Estado | Evidencia |
|---|---|---|
| R3-1 · M · bytes no UTF-8 → 22021 | **Cerrado para octet-stream**; el mismo tipo de fallo sale por form-urlencoded, ver R4-1 | Con `application/octet-stream`: `0xFF`, `C0 AF`, `C0 80`, `ED A0 80`, `F4 90 80 80`, `F8 88 80 80 80`, `E2 82` truncado, `E9` suelto, NUL literal, BOM, cuerpo vacío y `0xFF` solo → todos `400 RS007`. Ninguno devuelve texto de Postgres. |
| R3-2 · m · `1e-1000000` con dos códigos | **Cerrado** | Fijado a RS007 en la prueba; medido RS007. `1e-400` → RS001 (medido). |
| R3-3 · m · charset no validado | **Cerrado por diseño** | `text/plain` (cualquier charset) → `404 PGRST202`. Con `application/octet-stream; charset=utf-16` y bytes UTF-8 válidos → 200: el parámetro se ignora (sin efecto sobre los bytes). |
| R3-4 · m · claves repetidas en silencio | **Cerrado** | `p_quantity` repetida (1 y 5000) → RS007; `p_quantity` (escapada) repetida → RS007; `p_product_id` repetida → RS007; sin reserva. Mutación (la comprobación de repetidas se anula) → 2 pruebas fallan. |

## Directrices revisadas (T-03, ronda 4)
- **SEG-01**: búsqueda solo sobre ficheros versionados (`git grep`), sin leer `supabase/.temp/`. Coincidencias en `supabase/config.jsonc` (`env(...)`, referencias a variables, no valores). Ningún valor de clave en ficheros versionados. Historial completo no revisado.
- **SEG-02**: no aplica (sin Server Actions ni Route Handlers).
- **SEG-03**: octet-stream cubre tipos, rangos, claves repetidas y bytes. Lo abierto: controles en la clave (R4-4).
- **SEG-04 / TST-05**: sin `service_role` en `tests/` ni `src/` fuera de comentarios.
- **SEG-05**: R4-1 (M) y R4-2 (m) por plataforma. Dentro de la función, ningún texto de Postgres en los casos probados.
- **SEG-06**: catálogo: `reserve_stock(bytea)` es `security definer`, `search_path=''`, ejecutable solo por `authenticated`; `reserve_stock_checked` y auxiliares sin ejecución para clientes.
- **DAT-01 a DAT-06**: suite en verde tres veces (123/123); DAT-06: `db reset` desde cero con las 6 migraciones exit 0, sin editar las 5 anteriores.
- **TST-01**: mutación «la detección de claves repetidas no actúa» → 2 fallos (`clave repetida…`). Restaurado idéntico.
- **TST-02**: sin `.skip`, `.only` ni `.todo` en `tests/`; sin `as any`, `@ts-` ni `eslint-disable` en lo nuevo.
- **TST-03**: los casos de rechazo tienen control positivo (cuerpo bien formado → 200; `1e-400` → RS001).
- **TST-04**: suite completa tres veces. Aislado por fichero: no probado.
- **TST-05**: sin credenciales en las pruebas.
- **COD-01**: `npm run verify` → `LIMPIO`.
- **REP-02**: `package.json` y `package-lock.json` sin cambios.
- **UX-01 / UX-02 / DEP-01 / DEP-02 / REP-03 / COD-03 a COD-06**: no aplican a T-03.

## Intentos de rotura sin hallazgo
- Bytes crudos en octet-stream: ver R3-1 (todos RS007).
- JSON: `1e1000000`, `1e-1000000`, 200 000 dígitos, 20 000 niveles, `\u0000`, surrogate, JSON roto, `null` de nivel superior → RS007. Clave de 5 MB → RS002. Campo extra de 5 MB → RS007 (ronda 3).
- Duplicados con y sin escape → RS007.
- Espacios y saltos de línea entre tokens → 200. UTF-8 válido con `é` y emoji → 200.
- GET → `404 PGRST202`. Sin sesión → `42501` (aceptado por decisión).
- Carga y concurrencia: la suite llama por HTTP crudo (`tests/db/reservas.test.ts` usa `postReserve`).

## No probado
- Anon sobre R4-1 (solo usuario autenticado); anon y 42501 aceptado por decisión.
- Entorno alojado (tarea de despliegue). Cliente de la app con su propio `fetch` (T-05).
- Ejecución aislada por fichero (TST-04). Caducidad y transiciones (T-04). Invisibles (T-02b).
- Historial completo de git para SEG-01.

## Lo que impide aprobar
R4-1 (M). Es un 500 con texto interno del decodificador de PostgREST, alcanzable por peticiones fabricadas (no por la app), en cualquier tabla de la API. SEG-05 no distingue por qué capa sale el texto. Según la regla, no se aprueba. Si la persona decide aceptarlo como excepción escrita, o cerrarlo en la plataforma, la ronda siguiente lo revisa; aquí no lo rebajo.
