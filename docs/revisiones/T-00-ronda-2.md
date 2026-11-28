# Revisión T-00 · ronda 2 · 2026-11-28
**Veredicto**: APROBADO (con una condición sobre Linux, ver «No probado»)
**Medido**: `npm run verify` → `LIMPIO` (exit 0) en el árbol actual, y `LIMPIO` (exit 0) en un clon limpio (worktree desde HEAD `5dc17db` con los ficheros de la entrega, `npm ci` previo) · Supabase local: en marcha al terminar (parada y arranque controlados por Testing; `npx supabase status` sale con 0)

## Hallazgos
Ninguno B ni M abierto.

| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H4 | Criterio 1 de T-00 («funciona en Windows y en Linux») | m | Solo se ha ejecutado en Windows (Git Bash y PowerShell). No hay entorno Linux disponible aquí. El script no tiene ruta específica de sistema operativo (`spawnSync` con `shell: true`, `npx` y `next typegen`), por lo que no se espera fallo, pero no está comprobado. | Ejecutar `npm run verify` en un Linux (o en CI) antes de marcar T-00 como cerrada en `docs/tareas.md`. Mientras tanto, anotarlo como «no probado». |

Motivo de la gravedad menor: el criterio se pide explícitamente para Linux, pero el código no tiene ramas por sistema operativo y no hay evidencia de fallo. No se rebaja a «cumplido»: queda pendiente y visible.

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| H1 (COD-01, B): oráculo no pasa en clon limpio | **Cerrado** | Clon limpio desde HEAD con la entrega: `npm run verify` → `== tipos de Next (next typegen) ==`, tsc, eslint, vitest (`Tests 2 passed (2)`), build → `LIMPIO`, exit 0. `scripts/verify.mjs:9` añade `npx next typegen` antes de `tsc`. |
| H2 (COD-02, m): `as` sobre `JSON.parse` | **Cerrado** | `tests/db/global-setup.ts:47` `const parsed: unknown = JSON.parse(stdout)`; `parseLocalConnection(raw: unknown)` estrecha con `typeof`, `in` y comprobaciones de cadena (`:25-34`). `grep` de `\bas\b`, `\bany\b`, `@ts-ignore`, `eslint-disable` en los ficheros de la entrega: sin coincidencias. |
| H3 (COD-05, m): causa descartada en los `catch` | **Cerrado** | `describeExecError` (`:14-22`) conserva tipo y código de salida sin mensaje ni stderr. Con Supabase parado, la salida medida es: `Error: «supabase status» falló (Error (código 1)); arranca Supabase local con \`npx supabase start\` (requiere Docker)…` → `Fallo en: pruebas (vitest run)` / `NO LIMPIO`, exit 1. Fallo de forma (mutación en clon limpio que pide un campo inexistente `ANON_KEYX`): `no trae API_URL y ANON_KEY como texto`, sin valores. |

## Intentos de rotura que no encontraron nada
- Clon limpio con tipo roto (`src/_mutante-T00.ts`): `Fallo en: tipos (tsc --noEmit)` / `NO LIMPIO`, exit 1.
- Clon limpio con aserción invertida en `tests/db/smoke.test.ts`: `Tests 1 failed | 1 passed (2)` → `Fallo en: pruebas (vitest run)` / `NO LIMPIO`, exit 1. Restaurado; el fichero coincide con el del árbol principal.
- Supabase parado: NO LIMPIO en «pruebas» con el mensaje de arranque (ver H3). Supabase arrancado de nuevo; `docker ps` no muestra contenedores de este proyecto en estado distinto de «Up»/«healthy» salvo `supabase_vector` en «Restarting», que es el colector de logs ya conocido.
- `npm test` dos veces seguidas en el árbol principal: `Tests 2 passed (2)` en ambas.
- Aislamiento (ronda 1, no repetido: el cambio de `global-setup.ts` no toca el proyecto `unit`): `unit` solo pasa con Supabase parado; `db` solo y el fichero db aislado pasan.
- Secretos y patrones prohibidos en los ficheros de la entrega (`service_role`, `sb_secret_`, `eyJ`, `password =`, `postgres://`, `.skip`/`.only`/`.todo`, `console.log` fuera de `scripts/verify.mjs`): sin coincidencias de código. `service_role` aparece solo en un comentario (`tests/db/global-setup.ts:59`). No se leyó ningún fichero de variables de entorno.
- Alcance del diff: `git status` muestra solo los ficheros previstos de T-00, más `CLAUDE.md` y `docs/tareas.md` del orquestador (no son parte de la entrega). `package.json` solo añade los scripts `test` y `verify`: sin dependencias nuevas (REP-02). `supabase/.temp` y `supabase/.branches` ignorados.
- Directrices sin aplicación en T-00 (anotadas para no repetirlas): SEG-02, SEG-03, SEG-05, SEG-06, DAT-01 a DAT-04 y DAT-06 (no existen tablas ni migraciones: `supabase/migrations/` no existe); COD-03 (ningún fichero de la app usa APIs de Next; el uso de `next typegen` sigue la guía instalada que cita Develop); COD-04 (no hay capa de datos en `src/`); UX-01 y UX-02 (no hay interfaz); REP-03 (solo aplica a «README»).

## No probado
- **Linux** (criterio 1): no hay entorno disponible. Ver H4.
- Recorrido de `unit` con Supabase parado en esta ronda: no repetido (no cambió el proyecto `unit`), se mantiene el resultado de la ronda 1.
