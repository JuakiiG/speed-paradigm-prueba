// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OrderList } from "../../src/app/(panel)/pedidos/order-list";

afterEach(cleanup);

// T-11 criterion 2: the order list writes the quantity in the singular for one unit and in the plural for two.
const CONFIRMED_AT = "2026-11-30T10:00:00.000Z";

describe("lista de pedidos con la cantidad en singular y plural (T-11 · criterio 2)", () => {
  it.each([
    [1, "· 1 ud · confirmado el"],
    [2, "· 2 uds · confirmado el"],
  ])("writes the quantity %i of the order as «%s»", (quantity, texto) => {
    const result = { ok: true as const, value: [{ id: "a1", productName: "Martillo", quantity, confirmedAt: CONFIRMED_AT }] };
    render(<OrderList result={result} />);

    expect(screen.getByRole("listitem").textContent).toContain(texto);
  });
});
