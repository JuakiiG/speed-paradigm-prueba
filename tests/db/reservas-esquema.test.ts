import { describe, expect, it } from "vitest";
import { runLocalSql } from "./support/catalog";

// Schema invariants that no client can observe (DAT-01, DAT-05, SEG-06): read from the catalog
// through the Supabase CLI, read-only. Each query returns booleans or text, so no row is cast.
// Nothing here prepares data for other tests.
describe("esquema de reservas (T-03 · criterios 1 y 2)", () => {
  it("RLS activado en reservations", async () => {
    const result = await runLocalSql(
      "select c.relrowsecurity as enabled from pg_class c where c.oid = 'public.reservations'::regclass;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ enabled: true }]);
  });

  it("una política por operación en reservations: select abre la lectura y insert, update y delete se niegan", async () => {
    const result = await runLocalSql(
      "select string_agg(cmd, ',' order by cmd) as cmds from pg_policies " +
        "where schemaname = 'public' and tablename = 'reservations';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ cmds: "DELETE,INSERT,SELECT,UPDATE" }]);
  });

  it("unique (shop_id, idempotency_key) existe en reservations", async () => {
    const result = await runLocalSql(
      "select bool_or(pg_get_constraintdef(oid) = 'UNIQUE (shop_id, idempotency_key)') as present " +
        "from pg_constraint where conrelid = 'public.reservations'::regclass and contype = 'u';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ present: true }]);
  });

  it("check de cantidad: entre 1 y 10000", async () => {
    const result = await runLocalSql(
      "select bool_or(pg_get_constraintdef(oid) like '%quantity > 0%' and pg_get_constraintdef(oid) like '%quantity <= 10000%') as present " +
        "from pg_constraint where conrelid = 'public.reservations'::regclass and contype = 'c';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ present: true }]);
  });

  it("check de estado: solo pending, confirmed, cancelled y expired", async () => {
    const result = await runLocalSql(
      "select bool_or(pg_get_constraintdef(oid) like '%''pending''%' and pg_get_constraintdef(oid) like '%''expired''%') as present " +
        "from pg_constraint where conrelid = 'public.reservations'::regclass and contype = 'c';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ present: true }]);
  });

  it("FK compuesta: la reserva solo puede apuntar a un producto de su misma tienda", async () => {
    const result = await runLocalSql(
      "select bool_or(pg_get_constraintdef(oid) like 'FOREIGN KEY (product_id, shop_id) REFERENCES%products(id, shop_id)%') as present " +
        "from pg_constraint where conrelid = 'public.reservations'::regclass and contype = 'f';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ present: true }]);
  });

  it("reserve_stock es security definer con search_path vacío y solo la ejecutan usuarios con sesión", async () => {
    const result = await runLocalSql(
      "select coalesce(bool_or(c = 'search_path=\"\"'), false) as fixed, bool_and(p.prosecdef) as definer, " +
        "has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can, " +
        "has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_can " +
        "from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(p.proconfig) as c " +
        "where n.nspname = 'public' and p.proname = 'reserve_stock' group by p.oid;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ fixed: true, definer: true, anon_can: false, auth_can: true }]);
  });

  it("los clientes no tienen privilegio de escribir stock_reserved en products", async () => {
    const result = await runLocalSql(
      "select has_column_privilege('authenticated', 'public.products', 'stock_reserved', 'UPDATE') as can_update;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ can_update: false }]);
  });
});

// Ronda 2 (Testing H2): TRUNCATE, REFERENCES and TRIGGER bypass RLS, so client roles must not have them.
// The first check covers every table of public, including future ones (a new table with those grants fails it).
describe("privilegios de tabla de los clientes (T-03 ronda 2 · H2, DAT-01, DAT-02)", () => {
  it("ninguna tabla de public concede TRUNCATE, REFERENCES ni TRIGGER a anon ni a authenticated", async () => {
    const result = await runLocalSql(
      "select count(*)::int as n from pg_class c join pg_namespace s on s.oid = c.relnamespace " +
        "where s.nspname = 'public' and c.relkind in ('r', 'p') and (" +
        "has_table_privilege('anon', c.oid, 'TRUNCATE') or has_table_privilege('anon', c.oid, 'REFERENCES') " +
        "or has_table_privilege('anon', c.oid, 'TRIGGER') or has_table_privilege('authenticated', c.oid, 'TRUNCATE') " +
        "or has_table_privilege('authenticated', c.oid, 'REFERENCES') or has_table_privilege('authenticated', c.oid, 'TRIGGER'));",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ n: 0 }]);
  });

  it("reservations: authenticated solo lee; insert, update y delete no tienen privilegio para ningún cliente", async () => {
    const result = await runLocalSql(
      "select has_table_privilege('authenticated', 'public.reservations', 'SELECT') as auth_select, " +
        "has_table_privilege('authenticated', 'public.reservations', 'INSERT') as auth_insert, " +
        "has_table_privilege('authenticated', 'public.reservations', 'UPDATE') as auth_update, " +
        "has_table_privilege('authenticated', 'public.reservations', 'DELETE') as auth_delete, " +
        "has_table_privilege('anon', 'public.reservations', 'INSERT') as anon_insert, " +
        "has_table_privilege('anon', 'public.reservations', 'UPDATE') as anon_update, " +
        "has_table_privilege('anon', 'public.reservations', 'DELETE') as anon_delete;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([
      {
        auth_select: true,
        auth_insert: false,
        auth_update: false,
        auth_delete: false,
        anon_insert: false,
        anon_update: false,
        anon_delete: false,
      },
    ]);
  });
});

// Ronda 2 (Testing H5): auxiliary functions are called only by reserve_stock (which runs as its owner),
// so no client role may execute them directly.
describe("funciones auxiliares no ejecutables por clientes (T-03 ronda 2 · H5)", () => {
  it("trim_blank_edges, matching_reservation y la función del borrado no son ejecutables por anon ni authenticated", async () => {
    const result = await runLocalSql(
      "select bool_or(has_function_privilege('anon', p.oid, 'EXECUTE') or " +
        "has_function_privilege('authenticated', p.oid, 'EXECUTE')) as exposed, count(*)::int as n " +
        "from pg_proc p join pg_namespace s on s.oid = p.pronamespace " +
        "where s.nspname = 'public' and p.proname in ('trim_blank_edges', 'matching_reservation', 'keep_reserved_product_history', 'reserve_stock_checked');",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ exposed: false, n: 4 }]);
  });
});

// Ronda 2 (Testing H6): the product FK is restrict, and a trigger gives the domain error before it.
describe("borrado de productos con reservas en el catálogo (T-03 ronda 2 · H6)", () => {
  it("FK de reservations a products con ON DELETE RESTRICT", async () => {
    const result = await runLocalSql(
      "select bool_or(pg_get_constraintdef(oid) like '%ON DELETE RESTRICT%') as restricted " +
        "from pg_constraint where conrelid = 'public.reservations'::regclass and contype = 'f' " +
        "and pg_get_constraintdef(oid) like 'FOREIGN KEY (product_id, shop_id)%';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ restricted: true }]);
  });

  it("trigger BEFORE DELETE en products que da el error de dominio", async () => {
    const result = await runLocalSql(
      "select count(*)::int as n from pg_trigger " +
        "where tgrelid = 'public.products'::regclass and tgname = 'products_keep_reservation_history' and not tgisinternal;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ n: 1 }]);
  });
});

// Ronda 3 (Testing R2-1): one public reserve_stock, with a single unnamed text parameter. The jsonb
// signature of round 2 must not stay reachable through PostgREST under the same name.
describe("API de reserva: una sola firma pública (T-03 ronda 3)", () => {
  it("reserve_stock existe una sola vez, con un único parámetro sin nombre de tipo bytea", async () => {
    const result = await runLocalSql(
      "select count(*)::int as overloads, bool_and(p.pronargs = 1) as one_arg, " +
        "bool_and(p.proargtypes[0] = 'bytea'::regtype) as bytea_arg, " +
        "bool_and(p.proargnames is null) as unnamed " +
        "from pg_proc p join pg_namespace s on s.oid = p.pronamespace " +
        "where s.nspname = 'public' and p.proname = 'reserve_stock';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ overloads: 1, one_arg: true, bytea_arg: true, unnamed: true }]);
  });
});
