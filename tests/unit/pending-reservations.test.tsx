// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PendingReservations, type PendingRow } from "../../src/app/(panel)/reservas/pending-reservations";
import type { FormAction } from "../../src/lib/domain/form-state";

afterEach(cleanup);

const ROW: PendingRow = { id: "3c9d1e2f-4a5b-4c6d-8e7f-9a0b1c2d3e4f", productName: "Martillo", quantity: 2, expiresLabel: "1 dic, 10:00" };

// T-08 criterion 2: confirming or cancelling a reservation that is no longer pending. The refusal must stay visible
// when the page renders again without that reservation (the row leaves the list).
describe("lista de reservas pendientes (T-08 · criterio 2)", () => {
  it("keeps the refusal visible when the reservation leaves the list", async () => {
    const action = vi.fn<FormAction>(async () => ({ message: "La reserva ya no está pendiente" }));
    const { rerender } = render(<PendingReservations rows={[ROW]} action={action} enfocarEncabezado={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar la reserva de Martillo" }));
    expect(await screen.findByText("La reserva ya no está pendiente")).toBeTruthy();

    rerender(<PendingReservations rows={[]} action={action} enfocarEncabezado={() => {}} />);

    expect(screen.getByText("La reserva ya no está pendiente").getAttribute("role")).toBe("alert");
    expect(screen.getByText("No hay reservas pendientes.")).toBeTruthy();
  });

  // T-11 criterion 2: the quantity of the row, in the singular for one unit and in the plural for two.
  it.each([
    [1, "· 1 ud · caduca el 1 dic, 10:00"],
    [2, "· 2 uds · caduca el 1 dic, 10:00"],
  ])("writes the quantity %i of the row as «%s»", (quantity, texto) => {
    render(<PendingReservations rows={[{ ...ROW, quantity }]} action={vi.fn<FormAction>()} enfocarEncabezado={() => {}} />);

    expect(screen.getByRole("listitem").textContent).toContain(texto);
  });

  it("sends the id of its row and the decision of the button that was pressed", async () => {
    const action = vi.fn<FormAction>(async () => ({}));
    render(<PendingReservations rows={[ROW]} action={action} enfocarEncabezado={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar la reserva de Martillo" }));

    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const call = action.mock.calls[0];
    if (!call) throw new Error("la acción no se llamó");
    const [, formData] = call;
    expect(formData.get("reservationId")).toBe(ROW.id);
    expect(formData.get("decision")).toBe("cancel");
  });
});
