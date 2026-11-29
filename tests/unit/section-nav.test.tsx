// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// T-06 criteria 9 and 10: the header marks the current section, and a link shows while its navigation is in progress.
const navigation = vi.hoisted(() => ({ pathname: "/", pending: false }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

vi.mock("next/link", async (importOriginal) => {
  const original = await importOriginal<typeof import("next/link")>();
  return { ...original, useLinkStatus: () => ({ pending: navigation.pending }) };
});

import { SectionNav } from "../../src/app/(panel)/section-nav";

beforeEach(() => {
  navigation.pathname = "/";
  navigation.pending = false;
});

afterEach(cleanup);

describe("SectionNav (T-06 · criterio 10)", () => {
  it("lists Productos, Reservas and Pedidos in a navigation landmark", () => {
    render(<SectionNav />);

    const nav = screen.getByRole("navigation", { name: "Secciones" });
    expect(nav.querySelectorAll("a").length).toBe(3);
    expect(screen.getByRole("link", { name: "Productos" }).getAttribute("href")).toBe("/productos");
    expect(screen.getByRole("link", { name: "Reservas" }).getAttribute("href")).toBe("/reservas");
    expect(screen.getByRole("link", { name: "Pedidos" }).getAttribute("href")).toBe("/pedidos");
  });

  it("marks only the current section with aria-current", () => {
    navigation.pathname = "/productos/nuevo";
    render(<SectionNav />);

    expect(screen.getByRole("link", { name: "Productos" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Reservas" }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("link", { name: "Pedidos" }).getAttribute("aria-current")).toBeNull();
  });

  it("marks no section on the home page", () => {
    render(<SectionNav />);

    expect(document.querySelectorAll('[aria-current="page"]').length).toBe(0);
  });
});

describe("SectionNav pending state (T-06 · criterio 9)", () => {
  it("shows the text Cargando… inside the link while its navigation is in progress", () => {
    navigation.pending = true;
    render(<SectionNav />);

    expect(screen.getAllByRole("status").map((node) => node.textContent)).toEqual(["Cargando…", "Cargando…", "Cargando…"]);
  });

  it("shows nothing while no navigation is in progress", () => {
    render(<SectionNav />);

    expect(screen.queryByRole("status")).toBeNull();
  });
});
