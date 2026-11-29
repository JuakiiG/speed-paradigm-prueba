// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import LoginLoading from "../../src/app/login/loading";

afterEach(cleanup);

// H5 (UX-02): the login's initial document shows this fallback while the page checks for a session.
// The panel's loading file was removed: no initial load of the panel showed it (see round 3 report).
describe("loading state (UX-02)", () => {
  it("shows a status message while the login page loads", () => {
    render(<LoginLoading />);
    expect(screen.getByRole("status").textContent).toBe("Cargando…");
  });
});
