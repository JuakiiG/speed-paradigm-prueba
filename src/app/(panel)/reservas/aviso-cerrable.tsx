"use client";

import { useSyncExternalStore } from "react";

// The server HTML has the notice only: "Cerrar" needs JavaScript, so it is shown once the page has hydrated (T-10).
// The server snapshot is false and the client snapshot is true; nothing is subscribed, so nothing re-renders later.
function subscribeNothing(): () => void {
  return () => {};
}

export function AvisoCerrable({ mensaje, onCerrar }: { mensaje: string; onCerrar: () => void }) {
  const conJavaScript = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <p role="alert">{mensaje}</p>
      {conJavaScript ? (
        <button
          type="button"
          onClick={onCerrar}
          className="rounded-md px-2 py-0.5 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Cerrar
        </button>
      ) : null}
    </div>
  );
}
