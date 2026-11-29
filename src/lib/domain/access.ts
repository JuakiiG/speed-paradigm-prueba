// Access decisions as pure functions, so every redirect is tested without rendering a page (H3).
export type ShopState = "none" | "present" | "unreadable";
export type PanelDestination = "login" | "create-shop" | "panel" | "unavailable";

export function panelDestination(hasSession: boolean, shop: ShopState): PanelDestination {
  if (!hasSession) {
    return "login";
  }
  if (shop === "unreadable") {
    return "unavailable";
  }
  return shop === "present" ? "panel" : "create-shop";
}

export function loginDestination(hasSession: boolean): "panel" | "form" {
  return hasSession ? "panel" : "form";
}
