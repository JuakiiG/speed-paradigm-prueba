# Tareas

> Las define el orquestador (`CLAUDE.md`). Una tarea está hecha cuando cumple la «Definición de hecho» y tiene
> informe APROBADO en `docs/revisiones/`.

| Id | Tarea | Requisitos | Estado | Informe final |
|---|---|---|---|---|
| T-00 | Preparación: oráculo, Vitest y Supabase local | base de R1–R3, R5 | **aprobada** (ronda 2); criterio 1 en Linux pendiente (H4) → T-01 | [ronda 1 · RECHAZADO](revisiones/T-00-ronda-1.md) · [ronda 2 · APROBADO](revisiones/T-00-ronda-2.md) |
| T-01 | CI en GitHub Actions (Ubuntu): `npm run verify` con Supabase local en cada push; cierra H4 de T-00 | R5 | pendiente | — |

---

## T-00 · Preparación: oráculo, Vitest y Supabase local

**Objetivo**: que cualquier tarea posterior pueda escribir una prueba, verla fallar y comprobar el proyecto entero
con una sola orden que dice `LIMPIO` o `NO LIMPIO`.

**Criterios de aceptación** (cada uno con su comprobación):

1. **Oráculo.** `npm run verify` ejecuta, en este orden y parando en el primer fallo: `tsc --noEmit`, `eslint`,
   `vitest run` (proyectos `unit` y `db`) y `next build`. Su última línea es exactamente `LIMPIO` (código de salida 0)
   o `NO LIMPIO` (código distinto de 0), y dice qué paso falló. Funciona en Windows y en Linux (script de Node, no de
   shell). → *Se comprueba ejecutándolo en verde y rompiendo a propósito un tipo en un worktree: `NO LIMPIO`.*
2. **Vitest con dos proyectos.** `unit` (`tests/unit/**`, sin red) y `db` (`tests/db/**`, sin paralelismo entre
   ficheros). `npm test` ejecuta los dos. → *Configuración + salida de `npm test`.*
3. **Supabase local.** `supabase/` creado con `npx supabase init`; en su fichero de configuración, la confirmación
   de correo desactivada para el entorno local. → *`git diff` del fichero.*
   *(Aclaración del orquestador, ronda 1: la CLI 3.4.0 genera `supabase/config.jsonc`, no `config.toml`; se acepta
   el `.jsonc` y no se duplica la configuración.)*
4. **Credenciales sin exponerlas.** Un `globalSetup` del proyecto `db` obtiene la URL y la clave pública con
   `npx supabase status -o json` y las mete en `process.env` sin imprimirlas. Si Supabase local no está en marcha,
   el proyecto `db` **falla** con un mensaje claro («arranca Supabase local: npx supabase start»); nunca se salta en
   silencio. → *Ejecución con Supabase parado (falla con ese mensaje) y en marcha (pasa).*
5. **Pruebas de humo.** Una en `tests/unit/` y otra en `tests/db/` que, con la clave pública, registra un usuario con
   un correo único y comprueba que hay sesión. → *Salida de `npm test`.*
6. **Higiene.** Lo que genera Supabase local y no debe versionarse queda en `.gitignore`; `docs/ideas.md` creado
   (vacío, con su título). Ninguna dependencia nueva sin justificar.

**Excepción**: tarea de infraestructura, sin prueba roja previa (ver `CLAUDE.md`).

**Fuera de alcance**: esquema de negocio, Testing Library, validación de entrada (llegan con sus tareas).
