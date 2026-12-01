import "server-only";
import { loginDestination, panelDestination, type ShopState } from "../domain/access";
import type { Result } from "../domain/result";
import { getSession, getShop } from "./session";
import type { AppSupabaseClient, ShopDto } from "./types";

// What a panel page needs to know before it renders: where to send the visitor, or the shop to show.
export type PanelState =
  | { destination: "login" }
  | { destination: "create-shop" }
  | { destination: "panel"; shop: ShopDto }
  | { destination: "unavailable"; message: string };

// Reads the shop of the signed-in user. A parameter so tests can make this read fail; production uses getShop.
export type ShopReader = (client: AppSupabaseClient) => Promise<Result<ShopDto | null>>;

// Signed out → login; signed in without shop → creation form; with shop → panel. The rule lives in panelDestination.
export async function resolvePanelAccess(client: AppSupabaseClient, readShop: ShopReader = getShop): Promise<PanelState> {
  const session = await getSession(client);
  if (!session) {
    return { destination: "login" };
  }

  const shop = await readShop(client);
  const destination = panelDestination(true, shopStateOf(shop));
  if (!shop.ok) {
    return { destination: "unavailable", message: shop.message };
  }
  if (destination === "create-shop" || !shop.value) {
    return { destination: "create-shop" };
  }
  return { destination: "panel", shop: shop.value };
}

// Signed-in visitors go from /login to the panel; everyone else sees the form.
export async function resolveLoginAccess(client: AppSupabaseClient): Promise<"panel" | "form"> {
  const session = await getSession(client);
  return loginDestination(session !== null);
}

function shopStateOf(shop: Result<ShopDto | null>): ShopState {
  if (!shop.ok) {
    return "unreadable";
  }
  return shop.value ? "present" : "none";
}
