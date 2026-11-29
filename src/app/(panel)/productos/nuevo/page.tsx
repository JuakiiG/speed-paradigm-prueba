import { redirect } from "next/navigation";
import { resolvePanelAccess } from "../../../../lib/data/access";
import { createReadOnlySupabaseClient } from "../../../../lib/supabase/server";
import { createProductAction } from "../actions";
import { ProductForm } from "../product-form";

// Decides the access before it shows the form (same pattern as the panel).
export const instant = false;

export default async function ProductCreatePage() {
  const access = await resolvePanelAccess(await createReadOnlySupabaseClient());
  if (access.destination === "login") {
    redirect("/login");
  }
  if (access.destination === "create-shop") {
    redirect("/");
  }
  if (access.destination === "unavailable") {
    return <p role="alert">{access.message}</p>;
  }

  return (
    <section className="flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-semibold">Nuevo producto</h1>
      <ProductForm action={createProductAction} submitLabel="Guardar producto" />
    </section>
  );
}
