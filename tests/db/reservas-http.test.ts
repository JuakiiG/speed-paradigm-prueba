import { describe, expect, it } from "vitest";
import { insertProduct, setUpTwoShops } from "./support/fixtures";
import { postReserve } from "./support/reserve";

// Raw HTTP bodies, the way a hostile client sends them. No JS client here: supabase-js cannot send these
// literals or bytes. Every answer must be a 4xx with a domain code (RS00x), or PostgREST's own PGRST code
// when the request never reaches the function. Never a 5xx, never Postgres text.

// Words that only Postgres or the PostgREST parser produce. A domain message never contains them.
const LEAK =
  /postgres|violates|sqlstate|invalid input|invalid byte|byte sequence|encoding|utf8|overflow|stack depth|unsupported|syntax|22P|22003|22021|54001|PGRST1/i;

// Builds the body by hand, so the quantity and key can be any JSON text (including ones JSON.stringify
// would never produce).
function rawBody(productId: string, quantity: string, key: string): string {
  return `{"p_product_id":"${productId}","p_quantity":${quantity},"p_idempotency_key":${key}}`;
}

const encoder = new TextEncoder();

// A body with raw bytes in the key position: the valid prefix and suffix are UTF-8, the middle is given as is.
function bytesInKey(productId: string, middle: number[]): Uint8Array<ArrayBuffer> {
  const prefix = encoder.encode(`{"p_product_id":"${productId}","p_quantity":1,"p_idempotency_key":"`);
  const suffix = encoder.encode(`"}`);
  return new Uint8Array([...prefix, ...middle, ...suffix]);
}

// Expected codes per case: the domain code of the check that refuses the input.
const MALFORMED = ["RS007"];

describe("reserve_stock por HTTP: entradas crudas (T-03 ronda 3 · R2-1, R2-2)", () => {
  it("control positivo: un cuerpo bien formado reserva y responde 200 con la reserva", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "HTTP-OK", 10);

    const outcome = await postReserve(alice.accessToken, rawBody(productId, "1", '"http-ok"'));
    expect(outcome.status).toBe(200);
    expect(outcome.error).toBeNull();
    expect(outcome.data).toMatchObject({ quantity: 1, status: "pending" });
  });

  const cases: { label: string; body: (productId: string) => string; codes: string[] }[] = [
    { label: "cantidad 1e1000000 (desborda numeric)", body: (p) => rawBody(p, "1e1000000", '"k"'), codes: MALFORMED },
    { label: "cantidad 1e-1000000 (underflow)", body: (p) => rawBody(p, "1e-1000000", '"k"'), codes: MALFORMED },
    { label: "cantidad 1e-400 (underflow sin desbordar)", body: (p) => rawBody(p, "1e-400", '"k"'), codes: ["RS001"] },
    { label: "cantidad de 200 000 dígitos", body: (p) => rawBody(p, "1".repeat(200_000), '"k"'), codes: MALFORMED },
    {
      label: "cantidad anidada 20 000 niveles",
      body: (p) => rawBody(p, "[".repeat(20_000) + "]".repeat(20_000), '"k"'),
      codes: MALFORMED,
    },
    { label: "clave con \\u0000 escapado", body: (p) => rawBody(p, "1", '"a\\u0000b"'), codes: MALFORMED },
    { label: "clave con surrogate suelto \\ud800", body: (p) => rawBody(p, "1", '"\\ud800"'), codes: MALFORMED },
    { label: "byte NUL literal en la clave", body: (p) => rawBody(p, "1", '"a\u0000b"'), codes: MALFORMED },
    { label: "JSON roto", body: () => '{"p_product_id": ', codes: MALFORMED },
    { label: "cuerpo vacío", body: () => "", codes: MALFORMED },
    { label: "array de nivel superior", body: () => "[1,2,3]", codes: MALFORMED },
    { label: "número de nivel superior", body: () => "42", codes: MALFORMED },
    {
      label: "campo de más",
      body: (p) => `{"p_product_id":"${p}","p_quantity":1,"p_idempotency_key":"k","p_extra":1}`,
      codes: MALFORMED,
    },
    {
      label: "clave repetida: p_quantity 1 y luego 5000",
      body: (p) => `{"p_product_id":"${p}","p_quantity":1,"p_quantity":5000,"p_idempotency_key":"k"}`,
      codes: MALFORMED,
    },
    {
      label: "clave repetida en p_idempotency_key",
      body: (p) => `{"p_product_id":"${p}","p_quantity":1,"p_idempotency_key":"a","p_idempotency_key":"b"}`,
      codes: MALFORMED,
    },
    {
      label: "cantidad ausente",
      body: (p) => `{"p_product_id":"${p}","p_idempotency_key":"k"}`,
      codes: ["RS001"],
    },
    { label: "cantidad decimal 2.5", body: (p) => rawBody(p, "2.5", '"k"'), codes: ["RS001"] },
    { label: "clave ausente", body: (p) => `{"p_product_id":"${p}","p_quantity":1}`, codes: ["RS002"] },
    {
      label: "producto ausente",
      body: () => `{"p_quantity":1,"p_idempotency_key":"k"}`,
      codes: ["RS004"],
    },
    {
      label: "BOM UTF-8 al inicio del cuerpo",
      body: (p) => "﻿" + rawBody(p, "1", '"k"'),
      codes: MALFORMED,
    },
  ];

  it.each(cases)("$label: 4xx con código de dominio y sin texto de Postgres", async ({ body, codes }) => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "HTTP-BAD", 10);

    const outcome = await postReserve(alice.accessToken, body(productId));
    expect(outcome.status).toBeGreaterThanOrEqual(400);
    expect(outcome.status).toBeLessThan(500);
    expect(codes).toContain(outcome.error?.code);
    expect(outcome.error?.message ?? "").not.toMatch(LEAK);

    // Nothing reserved by a refused call.
    const { data } = await alice.client.from("reservations").select("id");
    expect(data).toEqual([]);
  });

  // Ronda 4 (Testing R3-1): bytes that are not UTF-8 must not reach Postgres as text. Each row is one
  // byte sequence in the key position of an otherwise valid body.
  const rawByteCases: { label: string; middle: number[] }[] = [
    { label: "0xFF suelto", middle: [0xff] },
    { label: "C0 AF (overlong)", middle: [0xc0, 0xaf] },
    { label: "ED A0 80 (surrogate codificado)", middle: [0xed, 0xa0, 0x80] },
    { label: "E9 suelto (latin1)", middle: [0xe9] },
    { label: "byte NUL", middle: [0x00] },
  ];

  it.each(rawByteCases)("bytes crudos no UTF-8 en la clave ($label): RS007, sin texto de Postgres", async ({ middle }) => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "HTTP-BYTES", 10);

    const outcome = await postReserve(alice.accessToken, bytesInKey(productId, middle));
    expect(outcome.status).toBeGreaterThanOrEqual(400);
    expect(outcome.status).toBeLessThan(500);
    expect(outcome.error?.code).toBe("RS007");
    expect(outcome.error?.message ?? "").not.toMatch(LEAK);
    expect(await alice.client.from("reservations").select("id").then((r) => r.data)).toEqual([]);
  });

  it("los mismos bytes con otros Content-Type no llegan a la función: PGRST202, sin texto de Postgres", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "HTTP-CT", 10);
    const bad = bytesInKey(productId, [0xff]);

    const contentTypes = [
      "text/plain;charset=utf-8",
      "text/plain;charset=utf-16",
      "text/plain;charset=latin1",
      "text/plain;charset=bogus",
      "text/plain",
      "application/json",
    ];
    for (const contentType of contentTypes) {
      const outcome = await postReserve(alice.accessToken, bad, contentType);
      // application/json is parsed by PostgREST itself: invalid bytes there are PGRST102 (400). Every other
      // type is not a function signature here: PGRST202 (404). Both are PostgREST codes, never Postgres text.
      const expected = contentType === "application/json" ? ["PGRST102", "PGRST202"] : ["PGRST202"];
      expect(expected, contentType).toContain(outcome.error?.code);
      expect(outcome.status, contentType).toBeGreaterThanOrEqual(400);
      expect(outcome.status, contentType).toBeLessThan(500);
      expect(outcome.error?.message ?? "", contentType).not.toMatch(LEAK);
    }
    expect(await alice.client.from("reservations").select("id").then((r) => r.data)).toEqual([]);
  });

  // Known limit (Testing R3-1, decision pending): PostgREST itself decodes form-urlencoded bodies as text
  // before any function runs. Invalid UTF-8 there is answered by PostgREST with HTTP 500 and code PGRSTX00.
  // The message is PostgREST's decoder text, not Postgres text, and the database layer cannot change it.
  // This test records the behaviour so it cannot change unnoticed; it is not a pass for the requirement.
  it("límite conocido: form-urlencoded con bytes no UTF-8 responde 500 PGRSTX00 (PostgREST, no Postgres)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "HTTP-FORM", 10);

    const outcome = await postReserve(alice.accessToken, bytesInKey(productId, [0xff]), "application/x-www-form-urlencoded");
    expect(outcome.status).toBe(500);
    expect(outcome.error?.code).toBe("PGRSTX00");
    expect(outcome.error?.message ?? "").not.toMatch(/postgres|sqlstate|22021|byte sequence/i);
    expect(await alice.client.from("reservations").select("id").then((r) => r.data)).toEqual([]);
  });

  it("sin sesión: 42501 (permiso); el mensaje de permiso lo genera Postgres y se deja escrito como límite", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "HTTP-ANON", 10);

    const outcome = await postReserve(null, rawBody(productId, "1", '"k"'));
    expect(outcome.status).toBeLessThan(500);
    expect(outcome.error?.code).toBe("42501");
  });
});
