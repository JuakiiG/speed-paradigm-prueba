export type SectionId = "productos" | "reservas" | "pedidos";

// The sections of the panel, in the order of the header. Reservas and Pedidos arrive with T-07.
export const SECTIONS: { id: SectionId; label: string; href: string }[] = [
  { id: "productos", label: "Productos", href: "/productos" },
  { id: "reservas", label: "Reservas", href: "/reservas" },
  { id: "pedidos", label: "Pedidos", href: "/pedidos" },
];

// The section a path belongs to, including its own sub-pages (/productos/nuevo). The home page belongs to none.
export function sectionForPath(pathname: string | null): SectionId | null {
  if (!pathname) {
    return null;
  }
  const section = SECTIONS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  return section ? section.id : null;
}
