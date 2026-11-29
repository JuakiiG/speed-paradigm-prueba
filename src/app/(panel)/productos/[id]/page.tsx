import { notFound, redirect } from "next/navigation";
import { resolvePanelAccess } from "../../../../lib/data/access";
import { getProduct, type ProductDto } from "../../../../lib/data/products";
import { formatPriceInput } from "../../../../lib/domain/product-format";
import { isProductId } from "../../../../lib/domain/product-input";
import { createReadOnlySupabaseClient } from "../../../../lib/supabase/server";
import { updateProductAction } from "../actions";
import { ProductForm, type ProductFormValues } from "../product-form";

// Decides the access before it reads the product. An address that is not a product of the shop is "not found".
export const instant = false;

export default async function ProductEditPage({ params }: PageProps<"/productos/[id]">) {
  const { id } = await params;
  const client = await createReadOnlySupabaseClient();
  const access = await resolvePanelAccess(client);
  if (access.destination === "login") {
    redirect("/login");
  }
  if (access.destination === "create-shop") {
    redirect("/");
  }
  if (access.destination === "unavailable") {
    return <p role="alert">{access.message}</p>;
  }
  if (!isProductId(id)) {
    notFound();
  }

  const product = await getProduct(client, id);
  if (!product.ok) {
    return <p role="alert">{product.message}</p>;
  }
  if (!product.value) {
    notFound();
  }

  // The id is bound on the server, so the form cannot point the update at another product.
  const action = updateProductAction.bind(null, product.value.id);
  return (
    <section className="flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-semibold">Editar producto</h1>
      <ProductForm action={action} submitLabel="Guardar cambios" initialValues={toFormValues(product.value)} />
    </section>
  );
}

function toFormValues(product: ProductDto): ProductFormValues {
  return {
    name: product.name,
    sku: product.sku,
    price: formatPriceInput(product.priceCents),
    stock: String(product.stockOnHand),
    threshold: String(product.lowStockThreshold),
  };
}
