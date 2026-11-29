// Access decisions as pure functions, so every redirect is tested without rendering a page (H3).
import { sectionForPath } from "./sections";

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

// What the proxy does before a page renders: a visitor without session is sent from the panel to /login, and a
// signed-in visitor is sent from /login to the panel. Everything else continues; the pages and the data layer decide the rest.
export type ProxyAction = "continue" | "login" | "panel";
export function proxyAction(pathname: string, hasSession: boolean): ProxyAction {
  if (pathname === "/login") {
    return hasSession ? "panel" : "continue";
  }
  const isPanel = pathname === "/" || sectionForPath(pathname) !== null;
  return isPanel && !hasSession ? "login" : "continue";
}
