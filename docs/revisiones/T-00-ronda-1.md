# Revisión T-00 · ronda 1 · 2026-11-28
**Veredicto**: RECHAZADO
**Medido**: `npm run verify` → `LIMPIO` (exit 0) en el árbol actual · Supabase local: en marcha (parada y arranque controlados por Testing; estado final verificado)

**Nota de medición**: el `LIMPIO` solo se obtiene porque `.next/` ya existe en este árbol. En un clon limpio (worktree temporal desde HEAD con los ficheros de la entrega) el mismo comando da `NO LIMPIO` en el paso de tipos (H1).

## Hallazgos
| Id | Directriz | Grav. | Evidencia | Qué hay que conseguir |
|---|---|---|---|---|
| H1 | COD-01 (criterio 1 de T-00) | B | Worktree temporal desde HEAD + ficheros de la entrega, `npm ci` y `npm run verify`: `src/app/layout.tsx(20,50): error TS2304: Cannot find name 'LayoutProps'.` → `Fallo en: tipos (tsc --noEmit)` / `NO LIMPIO`, exit 1. Causa: `tsconfig.json` incluye `.next/types/**/*.ts` y `next-env.d.ts`, ficheros generados y no versionados que no existen en un clon limpio. Tras `npx next typegen` en el worktree, `tsc --noEmit` pasa (exit 0). | Que `npm run verify` dé `LIMPIO` desde un clon limpio (p. ej. generando los tipos de Next dentro del propio oráculo antes de `tsc`), sin depender de un `next build` previo. Repetir la comprobación en un clon limpio. |
| H2 | COD-02 | m | `tests/db/global-setup.ts:33`: `return JSON.parse(stdout) as StatusJson;`. `JSON.parse` devuelve `any` y el `as` lo tipa sin validar la forma. No rompe nada hoy. | Tratar la salida como `unknown` y estrechar el tipo con una comprobación (p. ej. que es objeto y que `API_URL` y `ANON_KEY` son cadenas), en lugar de una aserción. |
| H3 | COD-05 | m | `tests/db/global-setup.ts:27-29` y `:34-35`: los `catch` descartan el error original y lanzan un mensaje genérico. Es deliberado para no filtrar detalles, pero se pierde la causa real (Docker parado, CLI rota o salida no JSON). Verificado: con Supabase parado aparece el mensaje esperado; la causa concreta no queda. | Conservar la causa sin valores (p. ej. tipo de error y código de salida) en el mensaje lanzado, o registrar que se ha descartado. |

## Ronda anterior
| Hallazgo | Estado | Evidencia |
|---|---|---|
| (primera ronda) | — | — |

## Criterios de T-00 medidos por Testing
- **C1 Oráculo**: LIMPIO en el árbol actual (`VERIFY_FINAL_EXIT=0`). NO LIMPIO con Supabase parado (paso «pruebas», mensaje «Supabase local no está en marcha: arráncalo con `npx supabase start`…»). NO LIMPIO con tipo roto (`src/_mutante-T00.ts`, paso «tipos»). Fallo: H1 en clon limpio. Orden de pasos en `scripts/verify.mjs:6-11`, para en el primer fallo (`:25-31`).
- **C2 Vitest dos proyectos**: `vitest.config.mts` con `unit` y `db`, `fileParallelism: false` y `globalSetup` solo en `db`. `npm test`: 2 ficheros, 2 pruebas, pasa.
- **C3 Confirmación de correo**: `supabase/config.jsonc:261` `"enable_confirmations": false` dentro del bloque `"email"` (que empieza en la línea 254 y la sección `sms` está en la 305). Efecto comprobado: `signUp` devuelve sesión no nula en la prueba de humo.
- **C4 Credenciales**: parado → falla con el mensaje claro (ver C1). En marcha → `npm test` pasa. Ninguna salida imprime valores; los logs se revisaron y solo contienen nombres de variables y mensajes.
- **C5 Pruebas de humo**: `tests/unit/smoke.test.ts` y `tests/db/smoke.test.ts` (correo y contraseña aleatorios por ejecución, `expect(data.session).not.toBeNull()`).
- **C6 Higiene**: `git check-ignore`: `supabase/.temp/x` y `supabase/.branches/x` ignorados por `supabase/.gitignore`; `.env.local` ignorado por `.gitignore:34`. `docs/ideas.md` existe con `# Ideas`. Sin dependencias nuevas: `git diff package.json` solo añade `test` y `verify`; `@supabase/supabase-js` ya estaba declarada.

## Intentos de rotura que no encontraron nada
- Oráculo con Supabase parado: NO LIMPIO en «pruebas», mensaje claro, exit 1. Tras la prueba, Supabase local se arrancó de nuevo y `npx supabase status` sale con 0.
- Tipo roto en worktree: NO LIMPIO en «tipos».
- Aserción invertida en `tests/db/smoke.test.ts` (worktree): vitest falla (`1 failed | 1 passed`, `AssertionError: expected { …(6) } to be null`). Restaurado: 2 pasan.
- `npm test` dos veces seguidas: 2/2 pasa ambas. Proyecto `unit` solo: pasa. Proyecto `db` solo: pasa. Fichero `tests/db/smoke.test.ts` aislado: pasa. `unit` con Supabase parado: pasa (no depende de la base).
- Secretos en los ficheros de la entrega: búsqueda de `sb_secret_`, `service_role` (solo en comentarios de `supabase/config.jsonc:25` y `tests/db/global-setup.ts:43`), `eyJ`, `password =`, `postgres://`: sin coincidencias en código. No se leyó ningún `.env*`.
- `.skip`, `.only`, `.todo` en `tests/`, `scripts/`, `vitest.config.mts`: ninguno.
- Parada de Supabase: `vitest` no se cuelga, sale con error y mensaje claro. Observación (no es hallazgo, es la decisión del orquestador): con Supabase parado, `npm test` completo falla entero, incluido `unit` (se ve como «Unhandled Errors»).
- DAT-01 / DAT-06 / SEG-02 / DAT-02: no aplican en T-00. `supabase/migrations/` no existe.

## No probado
- Linux (criterio 1 pide Windows y Linux): solo Windows, con Git Bash y PowerShell.
- UX-01 / UX-02: no aplican en T-00 (no hay interfaz).
- Recorrido completo de `npm run verify` en un clon limpio con `next typegen` previo: no se ha hecho; H1 impide el paso de tipos sin ese paso.
- Build de producción en Vercel: no aplica en T-00.
