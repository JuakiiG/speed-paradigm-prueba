// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AvisoCerrable } from "../../src/app/(panel)/reservas/aviso-cerrable";

afterEach(cleanup);

// T-10 criterion 3 and its clarification: "Cerrar" must not stay on the page doing nothing without JavaScript. The
// server HTML (what a page without JavaScript gets) has the notice and no button; with JavaScript the button closes it.
const MENSAJE = "No se pudo cancelar la reserva de Martillo (2 uds): ya no está pendiente.";

describe("aviso cerrable (T-10 · criterio 3 y su aclaración)", () => {
  it("the server HTML has the notice and no inert Cerrar button", () => {
    const html = renderToStaticMarkup(<AvisoCerrable mensaje={MENSAJE} onCerrar={() => {}} />);

    expect(html).toContain(MENSAJE);
    expect(html).not.toContain("Cerrar");
  });

  it("with JavaScript the Cerrar button is shown and calls the close handler", () => {
    const onCerrar = vi.fn();
    render(<AvisoCerrable mensaje={MENSAJE} onCerrar={onCerrar} />);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(onCerrar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe(MENSAJE);
  });
});
