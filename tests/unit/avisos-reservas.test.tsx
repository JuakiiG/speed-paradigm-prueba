// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AvisosDeReservas } from "../../src/app/(panel)/reservas/avisos-de-reservas";
import { ReserveForm, type ReserveOption } from "../../src/app/(panel)/reservas/reserve-form";
import { SeccionPendientes } from "../../src/app/(panel)/reservas/seccion-pendientes";
import type { PendingReservationDto } from "../../src/lib/data/reservations";
import type { FormAction } from "../../src/lib/domain/form-state";
import type { Result } from "../../src/lib/domain/result";

afterEach(cleanup);

// T-10 criteria 2, 3, 4 and 7, and the section rules of round 4. The section (heading, list, notice) and the reserve form
// share one screen, as in the page. Each action shows only its own notice; closing a notice never calls the server.
const DTO: PendingReservationDto = { id: "3c9d1e2f-4a5b-4c6d-8e7f-9a0b1c2d3e4f", productName: "Martillo", quantity: 2, expiresAt: "2026-12-01T09:00:00.000Z" };
const CON_RESERVAS: Result<PendingReservationDto[]> = { ok: true, value: [DTO] };
const SIN_RESERVAS: Result<PendingReservationDto[]> = { ok: true, value: [] };
const OPTIONS: ReserveOption[] = [{ id: "6f1c2a3e-8b7d-4e5f-9a0b-1c2d3e4f5a6b", label: "Café molido (CAF-500) · disponible 8" }];
const REFUSAL = "No se pudo cancelar la reserva de Martillo (2 uds): ya no está pendiente.";
const STOCK = "No hay stock suficiente. Disponibles ahora: 5";
const UNKNOWN = "Ha ocurrido un error inesperado. Inténtalo de nuevo";

// The section is the real component the page renders (not a copy): these tests check its own markup and focus.
function Screen({ decide, reserve, result = CON_RESERVAS }: { decide: FormAction; reserve: FormAction; result?: Result<PendingReservationDto[]> }) {
  return (
    <AvisosDeReservas>
      <SeccionPendientes result={result} action={decide} />
      <ReserveForm action={reserve} options={OPTIONS} idempotencyKey="clave-1" />
    </AvisosDeReservas>
  );
}

describe("avisos de la pantalla de reservas (T-10 · criterio 2)", () => {
  it("the refusal of a decision disappears when the user reserves", async () => {
    const decide = vi.fn<FormAction>(async () => ({ message: REFUSAL }));
    const reserve = vi.fn<FormAction>(async () => ({ message: STOCK }));
    render(<Screen decide={decide} reserve={reserve} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar la reserva de Martillo" }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Reservar" }));
    expect(await screen.findByText(STOCK)).toBeTruthy();
    expect(screen.queryByText(REFUSAL)).toBeNull();
  });

  it("the refusal of a reservation disappears when the user decides on another one", async () => {
    const decide = vi.fn<FormAction>(async () => ({ message: REFUSAL }));
    const reserve = vi.fn<FormAction>(async () => ({ message: STOCK }));
    render(<Screen decide={decide} reserve={reserve} />);

    fireEvent.click(screen.getByRole("button", { name: "Reservar" }));
    expect(await screen.findByText(STOCK)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar la reserva de Martillo" }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();
    expect(screen.queryByText(STOCK)).toBeNull();
  });
});

describe("cierre de un aviso (T-10 · criterios 3 y 7)", () => {
  it("Cerrar removes the notice of the list without calling the server", async () => {
    const decide = vi.fn<FormAction>(async () => ({ message: REFUSAL }));
    render(<Screen decide={decide} reserve={vi.fn<FormAction>(async () => ({}))} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar la reserva de Martillo" }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(screen.queryByText(REFUSAL)).toBeNull();
    expect(decide).toHaveBeenCalledTimes(1);
  });

  // Criterion 7 (corrected): after Cerrar the focus goes to the section heading, never to an action button (Enter on a
  // focused "Confirmar" would confirm a reservation by mistake).
  it("after Cerrar the focus goes to the Pendientes heading when there are reservations", async () => {
    const decide = vi.fn<FormAction>(async () => ({ message: REFUSAL }));
    render(<Screen decide={decide} reserve={vi.fn<FormAction>(async () => ({}))} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar la reserva de Martillo" }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Pendientes" }));
  });

  it("after Cerrar the focus goes to the Pendientes heading when the list is empty", async () => {
    const decide = vi.fn<FormAction>(async () => ({ message: REFUSAL }));
    const reserve = vi.fn<FormAction>(async () => ({}));
    const { rerender } = render(<Screen decide={decide} reserve={reserve} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar la reserva de Martillo" }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();

    // The refused reservation leaves the list (as after a real refusal), so no action button is left to focus.
    rerender(<Screen decide={decide} reserve={reserve} result={SIN_RESERVAS} />);
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(screen.queryAllByRole("button", { name: /Confirmar|Cancelar la reserva/ })).toHaveLength(0);
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Pendientes" }));
  });
});

describe("sección Pendientes (T-10 · ronda 4)", () => {
  it("the section is a region named by its own heading (accessible name)", () => {
    render(<Screen decide={vi.fn<FormAction>()} reserve={vi.fn<FormAction>()} />);

    const region = screen.getByRole("region", { name: "Pendientes" });
    expect(within(region).getByRole("heading", { name: "Pendientes" })).toBeTruthy();
  });

  it("the heading is a focus target (tabIndex -1), with reservations and with an empty list", () => {
    const { rerender } = render(<Screen decide={vi.fn<FormAction>()} reserve={vi.fn<FormAction>()} />);
    expect(screen.getByRole("heading", { name: "Pendientes" }).getAttribute("tabindex")).toBe("-1");

    rerender(<Screen decide={vi.fn<FormAction>()} reserve={vi.fn<FormAction>()} result={SIN_RESERVAS} />);
    expect(screen.getByRole("heading", { name: "Pendientes" }).getAttribute("tabindex")).toBe("-1");
  });

  it("the heading stays when the list cannot be read, with the read error in the section", () => {
    const fallo: Result<PendingReservationDto[]> = { ok: false, message: UNKNOWN };
    render(<Screen decide={vi.fn<FormAction>()} reserve={vi.fn<FormAction>()} result={fallo} />);

    const region = screen.getByRole("region", { name: "Pendientes" });
    expect(within(region).getByRole("heading", { name: "Pendientes" })).toBeTruthy();
    expect(within(region).getByRole("alert").textContent).toBe(UNKNOWN);
  });
});

describe("la clave conservada no depende del aviso (T-10 · criterio 4)", () => {
  it("the key kept after an unknown result survives a decision and the closing of the notice", async () => {
    const reserve = vi.fn<FormAction>(async () => ({
      message: UNKNOWN,
      values: { productId: OPTIONS[0]?.id ?? "", quantity: "2", idempotencyKey: "clave-tras-fallo" },
    }));
    const decide = vi.fn<FormAction>(async () => ({ message: REFUSAL }));
    const { container } = render(<Screen decide={decide} reserve={reserve} />);
    const hiddenKey = () => container.querySelector('input[name="idempotencyKey"]')?.getAttribute("value");

    fireEvent.click(screen.getByRole("button", { name: "Reservar" }));
    expect(await screen.findByText(UNKNOWN)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar la reserva de Martillo" }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(hiddenKey()).toBe("clave-tras-fallo");

    fireEvent.click(screen.getByRole("button", { name: "Reservar" }));
    await waitFor(() => expect(reserve).toHaveBeenCalledTimes(2));
    const second = reserve.mock.calls[1];
    if (!second) throw new Error("la segunda reserva no se envió");
    expect(second[1].get("idempotencyKey")).toBe("clave-tras-fallo");
  });
});
