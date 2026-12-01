import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FormOutcome, FormState } from "../../src/lib/domain/form-state";
import type { Result } from "../../src/lib/domain/result";

// T-08 round 2 (H1 of T-08): the Server Actions of /reservas route each decision to the right data function, and
// answer an unknown decision with the generic message. `redirect` is a double that throws, as the real one does;
// the data functions are doubles that return an outcome.
const doubles = vi.hoisted(() => ({
  confirmReservationFromForm: vi.fn<(client: unknown, reservationId: unknown) => Promise<Result<null>>>(),
  cancelReservationFromForm: vi.fn<(client: unknown, reservationId: unknown) => Promise<Result<null>>>(),
  reserveStockFromForm: vi.fn<(client: unknown, values: unknown) => Promise<FormOutcome<string>>>(),
  revalidatePath: vi.fn<(path: string) => void>(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`redirect:${url}`);
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: doubles.revalidatePath }));

vi.mock("../../src/lib/data/reservations", () => ({
  confirmReservationFromForm: doubles.confirmReservationFromForm,
  cancelReservationFromForm: doubles.cancelReservationFromForm,
  reserveStockFromForm: doubles.reserveStockFromForm,
}));

vi.mock("../../src/lib/supabase/server", () => ({
  createActionSupabaseClient: async () => "accion",
}));

import { decideReservationAction, reserveStockAction } from "../../src/app/(panel)/reservas/actions";

const RESERVATION_ID = "3c9d1e2f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const UNKNOWN_DECISION_MESSAGE = "No se pudo registrar la decisión. Vuelve a intentarlo.";

function decisionForm(decision: string | null): FormData {
  const formData = new FormData();
  formData.set("reservationId", RESERVATION_ID);
  if (decision !== null) formData.set("decision", decision);
  return formData;
}

beforeEach(() => {
  doubles.confirmReservationFromForm.mockReset();
  doubles.cancelReservationFromForm.mockReset();
  doubles.reserveStockFromForm.mockReset();
  doubles.revalidatePath.mockReset();
  doubles.confirmReservationFromForm.mockResolvedValue({ ok: true, value: null });
  doubles.cancelReservationFromForm.mockResolvedValue({ ok: true, value: null });
});

describe("decideReservationAction: enrutamiento de la decisión (T-08 · H1)", () => {
  it("confirm calls the confirm function with the reservation id, and not the cancel one", async () => {
    const state: FormState = await decideReservationAction({}, decisionForm("confirm"));

    expect(doubles.confirmReservationFromForm).toHaveBeenCalledTimes(1);
    expect(doubles.confirmReservationFromForm).toHaveBeenCalledWith("accion", RESERVATION_ID);
    expect(doubles.cancelReservationFromForm).not.toHaveBeenCalled();
    expect(state).toEqual({});
  });

  it("cancel calls the cancel function with the reservation id, and not the confirm one", async () => {
    const state: FormState = await decideReservationAction({}, decisionForm("cancel"));

    expect(doubles.cancelReservationFromForm).toHaveBeenCalledTimes(1);
    expect(doubles.cancelReservationFromForm).toHaveBeenCalledWith("accion", RESERVATION_ID);
    expect(doubles.confirmReservationFromForm).not.toHaveBeenCalled();
    expect(state).toEqual({});
  });

  it("revalidates the stock views and the orders after an accepted decision", async () => {
    await decideReservationAction({}, decisionForm("confirm"));

    expect(doubles.revalidatePath).toHaveBeenCalledWith("/pedidos");
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/reservas");
  });

  it.each([
    ["an unknown value", "borrar"],
    ["an empty value", ""],
    ["a missing field", null],
  ])("answers %s with the generic message and calls neither function", async (_name, decision) => {
    const state: FormState = await decideReservationAction({}, decisionForm(decision));

    expect(state).toEqual({ message: UNKNOWN_DECISION_MESSAGE });
    expect(doubles.confirmReservationFromForm).not.toHaveBeenCalled();
    expect(doubles.cancelReservationFromForm).not.toHaveBeenCalled();
    expect(doubles.revalidatePath).not.toHaveBeenCalled();
  });

  // T-09 (corrige una afirmación del T-08): antes esta prueba exigía que un rechazo no revalidara nada. Eso afirmaba
  // el defecto: con dos pestañas, la fila ya no pendiente seguía en la lista y el selector enseñaba el disponible
  // viejo. Un rechazo de la base también tiene que revalidar el stock, con el mismo aviso.
  it("shows the refusal of the data layer and revalidates the stock views", async () => {
    doubles.cancelReservationFromForm.mockResolvedValueOnce({ ok: false, message: "La reserva ya no está pendiente" });

    const state: FormState = await decideReservationAction({}, decisionForm("cancel"));

    expect(state).toEqual({ message: "La reserva ya no está pendiente" });
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/reservas");
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/productos");
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/");
  });
});

describe("reserveStockAction: envoltorio de reservar (T-08 · H1)", () => {
  it("reserves with the form values and goes back to /reservas", async () => {
    doubles.reserveStockFromForm.mockResolvedValueOnce({ ok: true, value: "reserva-1" });
    const formData = new FormData();
    formData.set("productId", RESERVATION_ID);
    formData.set("quantity", "2");
    formData.set("idempotencyKey", "clave-1");

    await expect(reserveStockAction({}, formData)).rejects.toThrow("redirect:/reservas");
    expect(doubles.reserveStockFromForm).toHaveBeenCalledWith("accion", {
      productId: RESERVATION_ID,
      quantity: "2",
      idempotencyKey: "clave-1",
    });
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/reservas");
  });

  it("returns the field errors, the message and the typed values, and redirects nowhere", async () => {
    doubles.reserveStockFromForm.mockResolvedValueOnce({
      ok: false,
      fieldErrors: { quantity: "Escribe una cantidad entera entre 1 y 10.000" },
      message: undefined,
    });
    const formData = new FormData();
    formData.set("productId", RESERVATION_ID);
    formData.set("quantity", "0");
    formData.set("idempotencyKey", "clave-1");

    const state: FormState = await reserveStockAction({}, formData);

    expect(state).toEqual({
      fieldErrors: { quantity: "Escribe una cantidad entera entre 1 y 10.000" },
      message: undefined,
      // T-09 round 2: a refused field echoes the key it was sent, so the next submit keeps it (nothing was stored).
      values: { productId: RESERVATION_ID, quantity: "0", idempotencyKey: "clave-1" },
    });
    expect(doubles.revalidatePath).not.toHaveBeenCalled();
  });

  // T-09 criterion 2: a refused reservation for lack of stock must refresh the selector, so its available number
  // matches the message. A validation error changes nothing, so it still revalidates nothing (test above).
  it("shows the stock message and revalidates the stock views when the stock is not enough", async () => {
    doubles.reserveStockFromForm.mockResolvedValueOnce({
      ok: false,
      fieldErrors: {},
      message: "No hay stock suficiente. Disponibles ahora: 5",
    });
    const formData = new FormData();
    formData.set("productId", RESERVATION_ID);
    formData.set("quantity", "9");
    formData.set("idempotencyKey", "clave-1");

    const state: FormState = await reserveStockAction({}, formData);

    expect(state).toEqual({
      fieldErrors: {},
      message: "No hay stock suficiente. Disponibles ahora: 5",
      // A database refusal carries no key: the page gives a new one (RS005 binds the old key to other data).
      values: { productId: RESERVATION_ID, quantity: "9" },
    });
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/reservas");
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/productos");
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/");
  });

  // T-09 round 2 (criterion 6): a result we do not know (network cut, timeout, unexpected code) may have stored the
  // reservation. The state keeps the key of that call, so the form sends it again and the retry gets that reservation.
  // Mutation: without the echo of the key the state has no key and this test fails.
  it("keeps the key of a call whose result is unknown, and still refreshes the stock views", async () => {
    doubles.reserveStockFromForm.mockResolvedValueOnce({
      ok: false,
      fieldErrors: {},
      message: "Ha ocurrido un error inesperado. Inténtalo de nuevo",
      resultUnknown: true,
    });
    const formData = new FormData();
    formData.set("productId", RESERVATION_ID);
    formData.set("quantity", "2");
    formData.set("idempotencyKey", "clave-1");

    const state: FormState = await reserveStockAction({}, formData);

    expect(state).toEqual({
      fieldErrors: {},
      message: "Ha ocurrido un error inesperado. Inténtalo de nuevo",
      values: { productId: RESERVATION_ID, quantity: "2", idempotencyKey: "clave-1" },
    });
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/reservas");
  });
});
