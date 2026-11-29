import { describe, expect, it } from "vitest";
import { SECTIONS, sectionForPath } from "../../src/lib/domain/sections";

// T-06 criterion 10: the header marks the section the visitor is in (aria-current).
describe("sectionForPath (T-06 · criterio 10)", () => {
  it("lists the three sections of the panel in order", () => {
    expect(SECTIONS.map((section) => section.label)).toEqual(["Productos", "Reservas", "Pedidos"]);
  });

  it.each([
    ["/productos", "productos"],
    ["/productos/nuevo", "productos"],
    ["/productos/0b6f0e52-8a4d-4c1e-9d3a-2f5b7c8d9e10", "productos"],
    ["/reservas", "reservas"],
    ["/pedidos", "pedidos"],
  ])("marks %s as %s", (pathname, section) => {
    expect(sectionForPath(pathname)).toBe(section);
  });

  it.each(["/", "/productosx", "/login", "", null])("marks no section for %j", (pathname) => {
    expect(sectionForPath(pathname)).toBeNull();
  });
});
