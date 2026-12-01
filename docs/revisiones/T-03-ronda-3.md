# Revisión T-03 · ronda 3 · 2026-11-28
**Veredicto**: RECHAZADO (1 hallazgo M: R3-1)
**Medido**: `npm run verify` → `LIMPIO` (exit 0; 9 ficheros / 114 pruebas) · Supabase local en marcha (tras el arranque `--no-backup` de las 17:38): `db reset` desde cero exit 0 con las 5 migraciones · `vitest --project db` tres veces seguidas: 8/8 ficheros, 113/113 pruebas en las tres; prueba más lenta medida: 4,46 s (límite 10 s).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| R3-1 | SEG-05 (HTTP crudo) | M | Peticiones HTTP crudas a `POST /rest/v1/rpc/reserve_stock`, como usuario autenticado. Cuerpo con el byte `0xFF` en la clave → **HTTP 400 `22021` «invalid byte sequence for encoding "UTF8": 0xff»**. Igual con `C0 AF` (overlong) y `ED A0 80` (surrogate codificado en UTF-8). Con `Content-Type: text/plain;charset=latin1` y el byte `E9` → **HTTP 400 `22021` «invalid byte sequence… 0xe9 0x22 0x7d»**. El fallo ocurre al convertir el cuerpo a texto de Postgres en PostgREST, antes de la función, por eso RS007 no puede responder. La suite no lo cubre: no hay caso de bytes crudos y la lista de palabras de fuga no incluye «byte sequence» ni «encoding». | Que ninguna secuencia de bytes devuelva texto de Postgres ni un 500: solo RS007 (o un error genérico sin texto de Postgres). Añadir pruebas con bytes crudos no UTF-8 y con charset distinto de utf-8. |
| R3-2 | TST (aserción) | m | `tests/db/reservas-http.test.ts`, caso «cantidad 1e-1000000 (underflow)»: `codes: ["RS001", "RS007"]`. Medido: `1e-1000000` → **RS007** (HTTP 400, «La petición no tiene el formato esperado»). Para esa entrada el resultado es fijo, así que la aserción amplia es menos determinista de lo necesario: un retroceso a RS001 pasaría en silencio. `1e-400` → RS001 (medido; es otro caso). | Fijar `RS007` en el caso; mantener `1e-400` como RS001. |
| R3-3 | SEG-03 / contrato | m | El contrato dice `Content-Type: text/plain;charset=utf-8`. Medido: `charset=utf-16` con bytes UTF-8 → 200; `charset=bogus` → 200; `text/plain` sin charset → 200. El charset no se valida. No es explotable por sí mismo; es la puerta de R3-1 (el latin1 ya falla). | Decidir y probar qué charset se acepta; rechazar lo demás con RS007 o documentar que PostgREST lo decide. |
| R3-4 | DAT / SEG-03 (ambigüedad) | m | JSON con clave repetida: `p_quantity: 1` seguido de `p_quantity: 5000` → **200**, se reserva 5000 (gana la última, en silencio). `5000` seguido de `"x"` → RS001. Una petición ambigua no se rechaza. Sin prueba. | Que una petición con claves repetidas se rechace con RS007, o que el comportamiento quede escrito y probado. |

## Ronda 2
| Hallazgo | Estado | Evidencia |
|---|---|---|
| R2-1 · M · texto de Postgres con JSON crudo (22003, 54001, 22P05) | **Cerrado para JSON**; los bytes no UTF-8 quedan abiertos como R3-1 | Medido con HTTP crudo: `1e1000000` → RS007; `1e-1000000` → RS007; `-1e1000000` → RS007; 200 000 dígitos → RS007; 20 000 niveles en cantidad → RS007; 20 000 niveles de objeto en clave → RS007; `\u0000` escapado → RS007; byte NUL literal → RS007; surrogate suelto → RS007; JSON roto → RS007; cuerpo vacío → RS007; `null` de nivel superior → RS007; 5 MB en clave → RS002; 5 MB de campo extra → RS007. Ninguna respuesta 5xx. |
| R2-2 · m · JSON roto → PGRST102 | **Cerrado** | `{"p_product_id": ` → RS007. |
| R2-3 · m · comentario del bloqueo (H3) | Sin acción; no revisado de nuevo en esta ronda | — |
| R2-4 · m · borrado de tienda con reservas sin prueba | **Cerrado** | Prueba «un cliente no borra su tienda aunque tenga reservas» (`tests/db/reservas.test.ts`, descripción «borrado de tiendas»): 0 filas, tienda y reserva siguen. |

## Directrices revisadas (T-03, ronda 3)
- **SEG-01**: búsqueda solo sobre ficheros versionados (`git grep`), sin leer `supabase/.temp/`: `sb_secret_` aparece en `.env.example:15` (solo el texto de ayuda, sin valor) y en `.claude/agents/testing.md:37` (la propia directriz). Sin asignaciones de contraseña con valor. Historial completo (`git log -p`) no revisado.
- **SEG-02**: no aplica (sin Server Actions ni Route Handlers).
- **SEG-03**: tipos, rangos y claves por HTTP crudo: cubiertos salvo bytes (R3-1), charset y claves repetidas (R3-3, R3-4).
- **SEG-04 / TST-05**: sin `service_role` en `src/` ni `tests/` (solo comentarios).
- **SEG-05**: R3-1 (M). El resto de casos JSON responde con código de dominio.
- **SEG-06**: `reserve_stock(text)` es `security definer` con `search_path = ''`. Catálogo: `reserve_stock(text)` ejecutable solo por `authenticated`; `reserve_stock_checked`, `matching_reservation`, `trim_blank_edges` y `keep_reserved_product_history` sin ejecución para clientes. Ninguna función de `public` es ejecutable por `anon` (catálogo: `anon_exec` = false en todas).
- **DAT-01**: RLS activado en las tablas de `public` (suite de catálogo).
- **DAT-02**: sin cambios respecto a la ronda 2 (pruebas de la suite en verde; escrituras directas 42501).
- **DAT-03 / DAT-04**: suite en verde tres veces; ronda 2 sin cambios en la lógica de la función interna.
- **DAT-05**: restricciones presentes (ronda 2).
- **DAT-06**: `db reset` desde cero exit 0 con las 5 migraciones; las 4 anteriores sin editar (la de ronda 3 es nueva).
- **TST-01**: mutación «se salta la comprobación de claves extra» → 1 fallo (`campo de más`) de 19 HTTP. Restaurado idéntico al original. Mutación de Develop («solo unique_violation») no repetida.
- **TST-02**: sin `.skip`, `.only` ni `.todo`; sin `as any`, `@ts-` ni `eslint-disable` en las líneas añadidas.
- **TST-03**: los casos «4xx» tienen control positivo (cuerpo bien formado → 200).
- **TST-04**: suite completa tres veces. Aislado por fichero: no probado.
- **TST-05**: sin `service_role`.
- **COD-01**: `npm run verify` → `LIMPIO` (114 pruebas).
- **REP-01**: ficheros fuera de la entrega en el árbol: `.claude/agents/develop.md` y `.claude/agents/testing.md` (orquestador), `docs/tareas.md` (orquestador). La entrega de T-03 coincide con la lista de Develop.
- **REP-02**: `package.json` y `package-lock.json` sin cambios.
- **COD-03 / COD-04 / COD-05 / COD-06 / UX-01 / UX-02 / DEP-01 / DEP-02 / REP-03**: no aplican a T-03 (sin cambios de app ni de despliegue).

## Intentos de rotura que no encontraron nada
- Exactos de códigos: ver R2-1. Ninguna respuesta 5xx en los casos JSON.
- `application/json` y `application/x-www-form-urlencoded` → 404 `PGRST202` (aceptado como decisión).
- Sin `Content-Type` → 404 `PGRST202`.
- `GET` con query → 404 `PGRST202`.
- POST con parámetros en la query → 400 `PGRST100` (mensaje de PostgREST; repite el valor de `p_product_id`; no es texto de Postgres).
- `Prefer: params=single-object` con `text/plain` → 200 (misma lógica, mismo resultado; no es un camino nuevo de reserva).
- Clave con `U+3000` → RS002; clave de 101 caracteres → RS002; UUID sin guiones → RS004; `1E2` (JSON válido) → 200; `01`, `+1`, `{...} xyz`, mayúsculas en las claves → RS007; cantidad objeto → RS001.
- Bytes: BOM UTF-8 y byte NUL fuera de cadena → RS007; `text/plain` sin charset → 200.
- Anon: `42501` (aceptado por decisión del orquestador).

## No probado
- Código de `1e-1000000` medido una sola vez (la entrada es fija; no hay variación esperada).
- Anon (solo el código 42501). Entorno alojado (tarea de despliegue). Cliente de la app con `global.fetch` (T-05).
- Borrado de tienda con un rol sin RLS.
- TRUNCATE por PostgREST (no expuesto; no intentado por REST).
- Ejecución aislada por fichero (TST-04). Caducidad y transiciones (T-04). Invisibles (T-02b).
- Historial completo de git para SEG-01.
