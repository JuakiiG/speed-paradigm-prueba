import { describe, expect, it } from "vitest";
import { runLocalSql } from "./support/catalog";
import { setUpTwoShops } from "./support/fixtures";

// Guards that no client key can observe: they read the catalog through the Supabase CLI
// (local owner, read-only where possible). No service_role is used.
describe("catálogo de la base (T-02 · SEG-06, DAT-05)", () => {
  it("create_shop fija search_path vacío", async () => {
    const result = await runLocalSql(
      "select coalesce(bool_or(c = 'search_path=\"\"'), false) as fixed " +
        "from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(p.proconfig) as c " +
        "where n.nspname = 'public' and p.proname = 'create_shop';",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toEqual([{ fixed: true }]);
  });

  it("shop_members admite una sola fila por usuario: una segunda pertenencia directa se rechaza", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();

    // The insert runs as the local owner, so RLS does not hide the real constraint.
    // A second membership for the same user must hit the primary key and be caught.
    // If it is admitted, the block raises and the whole statement is rolled back.
    const sql = `
do $$
begin
  insert into public.shop_members (user_id, shop_id) values ('${alice.userId}', '${aliceShopId}');
  raise exception 'SEGUNDA_PERTENENCIA_ADMITIDA';
exception when unique_violation then
  null;
end
$$;
`;
    const result = await runLocalSql(sql, false);
    expect(result.exitCode).toBe(0);
  });

  // The update check is the clause that names the criterion. Its SELECT twin also blocks a move,
  // so a behavioural test alone cannot tell them apart; the catalog can.
  it("las políticas de insert y update de productos exigen la tienda propia en with check", async () => {
    const result = await runLocalSql(
      "select policyname, with_check from pg_policies " +
        "where schemaname = 'public' and tablename = 'products' and cmd in ('INSERT', 'UPDATE') order by policyname;",
      true,
    );
    expect(result.exitCode).toBe(0);
    expect(result.rows).toHaveLength(2);
    for (const row of result.rows) {
      expect(JSON.stringify(row)).toContain("current_shop_id");
    }
  });
});
