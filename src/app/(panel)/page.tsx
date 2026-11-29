import Link from "next/link";
import { redirect } from "next/navigation";
import { resolvePanelAccess } from "../../lib/data/access";
import { listProducts, type ProductDto } from "../../lib/data/products";
import type { Result } from "../../lib/domain/result";
import { formatEuros } from "../../lib/domain/product-format";
import { availableStock, isLowStock } from "../../lib/domain/stock";
import { createReadOnlySupabaseClient } from "../../lib/supabase/server";
import { createShopAction } from "./actions";
import { CreateShopForm } from "./create-shop-form";

// Blocks on the server: the page resolves the access state before it reads any data. The router renders
// a page in parallel with its layout, so the layout check alone does not stop the page's content from streaming.
export const instant = false;

export default async function PanelPage() {
  const client = await createReadOnlySupabaseClient();
  const access = await resolvePanelAccess(client);

  if (access.destination === "login") {
    redirect("/login");
  }
  if (access.destination === "unavailable") {
    return <p role="alert">{access.message}</p>;
  }
  if (access.destination === "create-shop") {
    return (
      <section className="flex max-w-sm flex-col gap-4">
        <h1 className="text-2xl font-semibold">Crea tu tienda</h1>
        <p className="text-zinc-600 dark:text-zinc-400">Dale un nombre para empezar a gestionar productos y reservas.</p>
        <CreateShopForm action={createShopAction} />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{access.shop.name}</h1>
      <section aria-labelledby="stock-bajo" className="flex flex-col gap-3">
        <h2 id="stock-bajo" className="text-lg font-semibold">
          Stock bajo
        </h2>
        <LowStockList result={await listProducts(client)} />
      </section>
    </section>
  );
}

// Only the products whose available stock is at or under their threshold. Read errors are shown, never "all in order".
function LowStockList({ result }: { result: Result<ProductDto[]> }) {
  if (!result.ok) {
    return <p role="alert">{result.message}</p>;
  }
  const low = result.value.filter((product) =>
    isLowStock(product.stockOnHand, product.stockReserved, product.lowStockThreshold),
  );
  if (low.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">Todo en orden</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {low.map((product) => (
        <li key={product.id}>
          <Link href={`/productos/${product.id}`} className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700">
            {product.name}
          </Link>
          <span className="text-zinc-600 dark:text-zinc-400">
            {" "}
            · disponible {availableStock(product.stockOnHand, product.stockReserved)} (umbral {product.lowStockThreshold})
            {" "}· {formatEuros(product.priceCents)}
          </span>
        </li>
      ))}
    </ul>
  );
}
