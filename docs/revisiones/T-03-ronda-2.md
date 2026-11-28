# Revisión T-03 · ronda 2 · 2026-11-28
**Veredicto**: RECHAZADO (1 hallazgo M: R2-1, residuo de H1)
**Medido**: `npm run verify` → `LIMPIO` (exit 0; 8 ficheros / 93 pruebas) (última línea copiada) · Supabase local en marcha: `db reset` desde cero exit 0 con las 4 migraciones; `vitest --project db` tres veces seguidas: 7/7 ficheros, 92/92 pruebas en las tres; duración máxima medida de una prueba de BD: 2,96 s (límite 10 s). Migración de ronda 1 sin editar: sha256 `ce339dbc448b34406b56` igual que en la ronda 1.

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| R2-1 | SEG-05 (residuo de H1) | M | Peticiones HTTP crudas (fetch con cuerpo JSON literal) a `/rest/v1/rpc/reserve_stock`, como usuario de prueba: `p_quantity: 1e1000000` → **HTTP 400 `22003` «value overflows numeric format»**; `1e-1000000` → igual; 200 000 dígitos → igual. Anidamiento de 20 000 niveles en `p_quantity` o `p_product_id` → **HTTP 500 `54001` «stack depth limit exceeded»**. `p_idempotency_key` con `\u0000` → **HTTP 400 `22P05` «unsupported Unicode escape sequence»**. El fallo ocurre al parsear el JSON en PostgREST, antes de entrar en la función, que por eso no puede responder con su código de dominio. | Que ninguna entrada JSON, por grande, profunda o mal formada, devuelva texto de Postgres ni un 500 al cliente: solo códigos de dominio o un error genérico. Prueba por la entrada HTTP real (cuerpo crudo), no con supabase-js, que no puede enviar esos literales. |
| R2-2 | SEG-05 (PostgREST) | m | Cuerpo JSON roto → `HTTP 400 PGRST102 «Empty or invalid json»`. Es mensaje de PostgREST, no de Postgres. | Mismo criterio que R2-1 si el orquestador lo quiere cerrar; hoy no es texto de Postgres. |
| R2-3 | TST-01 | m | Mutación de `for no key update` no repetida en esta ronda; se acepta la decisión del orquestador sobre H3. El comentario de la migración (líneas del bloque «This statement is also the existence check…») dice que la sentencia es la comprobación de existencia, que hace esperar a un DELETE concurrente y que no protege el stock. Es exactamente lo acordado; nada más. | Ninguna acción; queda constancia de que H3 se cierra por decisión, sin prueba. |
| R2-4 | TST (efecto colateral) | m | Borrar una tienda con productos que tienen reservas falla con RS006 (cascada por el trigger). Sin prueba. Un cliente no puede borrar tiendas (`shops_delete_denied`); solo lo haría un rol sin RLS. | Prueba o nota explícita de que no es alcanzable por cliente. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 · M · tipos incorrectos llegan como texto de Postgres | **Parcial**: cerrado para los tipos JSON (RS001/RS002/RS004) y para `p_product_id` no UUID; abierto para JSON crudo, ver R2-1 | Sondeo: `true`, `[1]`, `{}`, `null`, `"5"`, `"1e2"` → códigos de dominio. Con literales crudos, ver R2-1. |
| H2 · M · TRUNCATE, REFERENCES y TRIGGER para clientes | **Cerrado** | Catálogo: ninguna tabla de `public` concede esos privilegios a `anon` ni a `authenticated`. Sondeo como superusuario en bloque revertido: `authenticated` → `TRUNCATE reservations` denegado. Tabla temporal nueva: `anon_trunc=false auth_trunc=false auth_refs=false auth_select=true` (privilegios por defecto aplicados). |
| H3 · m · `for no key update` sin prueba | **Aceptado por decisión** del orquestador (sin prueba); comentario revisado (R2-3) | El invariante de stock lo mantiene la actualización condicional: 3 ejecuciones de concurrencia mixta (24 clientes, stock 17) → suma aceptada 17 = reservado en las tres. |
| H4 · m · clave no texto | **Cerrado** | `["a"]`, `12345`, `{}`, `true`, `null` → RS002 (pruebas `it.each`). |
| H5 · m · auxiliares ejecutables por clientes | **Cerrado** | Catálogo: `trim_blank_edges`, `matching_reservation` y `keep_reserved_product_history` sin `EXECUTE` para `anon` ni `authenticated`. Las llamadas internas desde `reserve_stock` siguen funcionando (control positivo). |
| H6 · m · borrado de producto con reservas borra el historial | **Cerrado** | Sondeo (5 iteraciones): borrado en paralelo con 3 reservas → `RS006` y las 3 reservas siguen; si el borrado va primero → `deleted=1` y las reservas dan `RS004`; sin restos (`reservationsLeft=0`, `productExists=0`) y sin fuga de texto de Postgres. Borrado ajeno (Bob sobre producto de Alice con reservas): 0 filas, sin error, stock intacto. |
| H7 · m · timeout de 30 s | **Cerrado** | `testTimeout: 10_000`; prueba más lenta medida: 2,96 s. |

## Directrices revisadas (T-03, ronda 2)
- **SEG-01**: `grep` de patrones en `tests/`, `src/`, `supabase/`, `docs/`: sin claves en el repositorio. Una coincidencia en `supabase/.temp/start-secrets/…/docker.env` (clave interna del stack local de Supabase): **no versionada** (`supabase/.gitignore` la excluye, `git ls-files supabase/.temp` = 0). El valor se imprimió en la salida de esta sesión; es clave de desarrollo local, no de producción. Historial completo (`git log -p`) no revisado.
- **SEG-02**: no aplica (sin Server Actions ni Route Handlers).
- **SEG-03**: tipos y rangos probados por la entrada real: R2-1 para JSON crudo, el resto cerrado.
- **SEG-04**: sin `service_role` en `src/`; `database.types.ts` sin secretos.
- **SEG-05**: R2-1 (M), R2-2 (m).
- **SEG-06**: `reserve_stock` es `security definer` con `search_path = ''`, `anon` sin `EXECUTE`, comprobación de `auth.uid()` y de tienda dentro. Auxiliares cerradas (H5).
- **DAT-01**: `relrowsecurity = true` en las 4 tablas de `public` (prueba de catálogo en la suite).
- **DAT-02**: Bob no ve ni borra nada de Alice (lectura 0 filas; borrado 0 filas; escrituras directas `42501`). Reserva de producto ajeno = `RS004`, igual que inexistente.
- **DAT-03**: concurrencia mixta (3 ejecuciones × 24 clientes, stock 17), y 10 × 1 sobre 5 en la suite (3 ejecuciones): exactamente lo que cabe, sin negativos.
- **DAT-04**: misma clave con 8 llamadas, 3 cantidades y 2 productos: 3 aciertos con la misma `id`, 5 × `RS005`, stock movido solo en el ganador (producto 1, cantidad 2). Reintento tras `RS003` con la misma clave: `RS003`, luego `OK`.
- **DAT-05**: restricciones en catálogo; inserción directa de cantidad 0 como superusuario en bloque revertido → `check_violation (23514)` (ronda 1).
- **DAT-06**: `db reset` desde cero: 4 `Applying migration`, exit 0. Migración de ronda 1 sin editar (hash igual). Migración nueva de ronda 2 aditiva (drop/add de FK y función con firma nueva).
- **TST-01**: pruebas nuevas de tipos, privilegios, auxiliares y borrado; la mutación de H3 queda fuera por decisión (R2-3).
- **TST-02**: sin `.skip`, `.only` ni `.todo` en `tests/`; sin `as any`, `@ts-` ni `eslint-disable` en las líneas añadidas.
- **TST-03**: «0 filas» y «denegado» tienen control positivo (p. ej. el propio usuario sí ve y borra su producto libre).
- **TST-04**: suite completa dos veces seguidas más la tercera en la medición final (3 × 92/92). Ejecución aislada de cada fichero: **no probado**.
- **TST-05**: sin `service_role` en `tests/`; las credenciales salen de `globalSetup`.
- **COD-01**: `npm run verify` → `LIMPIO` (exit 0; 8 ficheros / 93 pruebas) (8 ficheros, 93 pruebas).
- **COD-02**: greps en las líneas añadidas: sin coincidencias.
- **COD-03 / COD-04 / COD-05 / COD-06**: sin cambios en `src/` distintos de `database.types.ts` regenerado; no aplican.
- **REP-01**: ficheros de la entrega dentro del alcance (migración nueva, pruebas, config, tipos, fixtures). `docs/tareas.md` es del orquestador.
- **REP-02**: `package.json` y `package-lock.json` sin cambios.
- **UX-01 / UX-02 / DEP-01 / DEP-02 / REP-03**: no aplican a T-03.

## Intentos de rotura que no encontraron nada
- Concurrencia mixta, idempotencia con datos distintos, reintento tras RS003 (ver DAT-03 y DAT-04).
- Escrituras directas y lectura ajena (ver DAT-02).
- Tabla futura: `anon` y `authenticated` sin `TRUNCATE`, `REFERENCES` ni `TRIGGER` (privilegios por defecto aplicados, probado con una tabla temporal en bloque revertido).
- Carrera de borrado: 5 iteraciones, sin restos ni fugas (ver H6). No es determinista; no basta para afirmar que no hay carrera, solo que no aparece en 5 intentos.
- UUID en mayúsculas aceptado (válido); UUID con llaves → RS004; cantidad `1.0` aceptada como 1; `-0` → RS001.
- Clave de 1 MB → RS002 sin texto de Postgres.

## No probado
- TRUNCATE por PostgREST (no expone TRUNCATE; no se ha intentado por REST).
- Borrado de tienda con reservas (RS006 en cascada): no alcanzable por cliente; sin prueba.
- Carrera de borrado con garantía determinista (ver H6).
- Ejecución aislada de cada fichero (TST-04).
- Caducidad y transiciones (T-04); invisibles en la clave (T-02b); mensajes en producción.
- Historial completo de git para SEG-01.
