const KEY = "nt-truck";

/** Reads ?camion=XX from the current URL (QR entry) and remembers it. */
export function captureTruckFromUrl() {
  if (typeof window === "undefined") return;
  const param = new URLSearchParams(window.location.search).get("camion");
  if (param && /^[A-Za-z0-9-]{1,10}$/.test(param)) {
    window.localStorage.setItem(KEY, param);
  }
}

export function getTruckId(): string {
  if (typeof window === "undefined") return "01";
  return window.localStorage.getItem(KEY) || "01";
}
