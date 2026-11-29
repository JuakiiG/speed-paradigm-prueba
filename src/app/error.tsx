"use client";

// Shown for unexpected errors. It never prints error.message: that text can come from the server or the database.
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-4 px-4">
      <h1 className="text-2xl font-semibold">Algo no ha funcionado</h1>
      <p className="text-zinc-700">Ha ocurrido un error inesperado. Inténtalo de nuevo.</p>
      <button
        type="button"
        onClick={reset}
        className="self-start rounded-md bg-zinc-900 px-4 py-2 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        Reintentar
      </button>
    </main>
  );
}
