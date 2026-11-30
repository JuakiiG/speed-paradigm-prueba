"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

// Which action of the reservations screen the user ran last (T-10). A notice shows only while its own action is the
// last one: a refusal never stays on top of another action, and hiding it never resets the state of its form.
export type OrigenDelAviso = "reserva" | "decision";

type PantallaDeAvisos = { activo: OrigenDelAviso | null; marcar: (origen: OrigenDelAviso) => void };

const SIN_PANTALLA: PantallaDeAvisos = { activo: null, marcar: () => {} };
const PantallaDeAvisosContext = createContext<PantallaDeAvisos>(SIN_PANTALLA);

export function AvisosDeReservas({ children }: { children: ReactNode }) {
  const [activo, setActivo] = useState<OrigenDelAviso | null>(null);
  return <PantallaDeAvisosContext.Provider value={{ activo, marcar: setActivo }}>{children}</PantallaDeAvisosContext.Provider>;
}

// Before any action every notice is visible (a screen without the provider behaves the same).
export function useOrigenDelAviso(origen: OrigenDelAviso): { visible: boolean; marcarComoActivo: () => void } {
  const { activo, marcar } = useContext(PantallaDeAvisosContext);
  return {
    visible: activo === null || activo === origen,
    marcarComoActivo: () => marcar(origen),
  };
}
