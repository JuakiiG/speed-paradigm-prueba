import Link from "next/link";
import { redirect } from "next/navigation";
import { resolvePanelAccess } from "../../../lib/data/access";
import { listProducts, type ProductDto } from "../../../lib/data/products";
import { formatEuros } from "../../../lib/domain/product-format";
import { availableStock, isLowStock } from "../../../lib/domain/stock";
import { createReadOnlySupabaseClient } from "../../../lib/supabase/server";

// Decides the access before it reads a product (same pattern as the panel). The table is read on the server.
export const instant = false;

export default async function ProductsPage() {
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

  const products = await listProducts(client);
  if (!products.ok) {
    return <p role="alert">{products.message}</p>;
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Productos</h1>
        <Link
          href="/productos/nuevo"
          className="rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Nuevo producto
        </Link>
      </div>
      {products.value.length === 0 ? <EmptyProducts /> : <ProductTable products={products.value} />}
    </section>
  );
}

function EmptyProducts() {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-zinc-300 p-6 dark:border-zinc-700">
      <p>Todavía no tienes productos.</p>
      <Link href="/productos/nuevo" className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700">
        Añade el primero
      </Link>
    </div>
  );
}

// The warning is text ("Stock bajo"), not only colour. Numbers are the stored ones; the available stock is computed here.
function ProductTable({ products }: { products: ProductDto[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Productos de tu tienda</caption>
        <thead className="border-b border-zinc-200 dark:border-zinc-800">
          <tr>
            <th scope="col" className="py-2 pr-3 font-semibold">Nombre</th>
            <th scope="col" className="py-2 pr-3 font-semibold">SKU</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Precio</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Físico</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Reservado</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Disponible</th>
            <th scope="col" className="py-2 font-semibold">Aviso</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <ProductRow key={product.id} product={product} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProductRow({ product }: { product: ProductDto }) {
  const available = availableStock(product.stockOnHand, product.stockReserved);
  const low = isLowStock(product.stockOnHand, product.stockReserved, product.lowStockThreshold);

  return (
    <tr className="border-b border-zinc-100 dark:border-zinc-900">
      <td className="py-2 pr-3">
        <Link href={`/productos/${product.id}`} className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700">
          {product.name}
        </Link>
      </td>
      <td className="py-2 pr-3">{product.sku}</td>
      <td className="py-2 pr-3 text-right">{formatEuros(product.priceCents)}</td>
      <td className="py-2 pr-3 text-right">{product.stockOnHand}</td>
      <td className="py-2 pr-3 text-right">{product.stockReserved}</td>
      <td className="py-2 pr-3 text-right">{available}</td>
      <td className="py-2 font-medium">{low ? "Stock bajo" : ""}</td>
    </tr>
  );
}
