import { describe, expect, it } from "vitest";
import { runLocalSql } from "./support/catalog";

// Catalog checks for the T-04 functions (T-04 · criterios 1 y 8). Read-only, through the Supabase CLI.
// The functions themselves are exercised as real users in ciclo-reserva.test.ts.
describe("funciones del ciclo de reserva: firma, seguridad y privilegios (T-04 · criterio 1)", () => {
  it("las tres funciones existen con su firma, son security definer con search_path vacío y devuelven lo previsto", async () => {
    const result = await runLocalSql(
      "select p.proname, pg_get_function_identity_arguments(p.oid) as args, " +
        "p.prosecdef as definer, " +
        "exists (select 1 from unnest(p.proconfig) as c where c = 'search_path=\"\"') as fixed_path, " +
        "p.prorettype = 'public.reservations'::regtype as returns_reservation, " +
        "p.prorettype = 'integer'::regtype as returns_integer " +
        "from pg_proc p join pg_namespace n on n.oid = p.pronamespace " +
        "where n.nspname = 'public' and p.proname in ('confirm_reservation', 'cancel_reservation', 'release_expired_reservations') " +
        "order by p.proname;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([
      {
        proname: "cancel_reservation",
        args: "p_reservation_id uuid",
        definer: true,
        fixed_path: true,
        returns_reservation: true,
        returns_integer: false,
      },
      {
        proname: "confirm_reservation",
        args: "p_reservation_id uuid",
        definer: true,
        fixed_path: true,
        returns_reservation: true,
        returns_integer: false,
      },
      {
        proname: "release_expired_reservations",
        args: "",
        definer: true,
        fixed_path: true,
        returns_reservation: false,
        returns_integer: true,
      },
    ]);
  });

  it("solo authenticated puede ejecutar las tres funciones: anon y public no", async () => {
    const result = await runLocalSql(
      "select p.proname, " +
        "has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_can, " +
        "has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can, " +
        "has_function_privilege('public', p.oid, 'EXECUTE') as public_can " +
        "from pg_proc p join pg_namespace n on n.oid = p.pronamespace " +
        "where n.nspname = 'public' and p.proname in ('confirm_reservation', 'cancel_reservation', 'release_expired_reservations') " +
        "order by p.proname;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([
      { proname: "cancel_reservation", auth_can: true, anon_can: false, public_can: false },
      { proname: "confirm_reservation", auth_can: true, anon_can: false, public_can: false },
      { proname: "release_expired_reservations", auth_can: true, anon_can: false, public_can: false },
    ]);
  });
});

// T-04 · criterio 8: the new functions do not open a write path to the clients (checked with the other
// privilege catalog tests in reservas-esquema.test.ts; this one checks the stock column stays closed).
describe("el ciclo no abre escritura directa (T-04 · criterio 8)", () => {
  it("stock_reserved sigue sin UPDATE para authenticated y reservations sigue sin INSERT, UPDATE ni DELETE", async () => {
    const result = await runLocalSql(
      "select has_column_privilege('authenticated', 'public.products', 'stock_reserved', 'UPDATE') as stock_reserved_update, " +
        "has_table_privilege('authenticated', 'public.reservations', 'UPDATE') as reservations_update, " +
        "has_table_privilege('authenticated', 'public.reservations', 'DELETE') as reservations_delete, " +
        "has_table_privilege('authenticated', 'public.reservations', 'INSERT') as reservations_insert;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([
      { stock_reserved_update: false, reservations_update: false, reservations_delete: false, reservations_insert: false },
    ]);
  });
});
