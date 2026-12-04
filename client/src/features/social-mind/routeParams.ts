import { SOCIAL_MIND_ROUTE, SOCIAL_MIND_ROUTE_SCOPE } from "@/data/socialMindDiscovery";
import { isSocialMindAge, SOCIAL_MIND_DIRECT_MIN_MONTHS } from "@shared/social-mind-contract";
import { leavesSondaRoute } from "@/lib/sondaDezQuality";

export function socialMindRouteParam(name: "months" | "patientId", hash: string, search: string): string {
  const [path, hashQuery] = hash.replace(/^#/, "").split("?");
  if (path === "/pragmatica") {
    if (name !== "months" || hashQuery === undefined) return "";
    const months = new URLSearchParams(hashQuery).get("months")?.trim() ?? "";
    return /^\d{1,3}$/.test(months) && isSocialMindAge(Number(months)) &&
      Number(months) >= SOCIAL_MIND_DIRECT_MIN_MONTHS ? months : "";
  }
  if (path !== SOCIAL_MIND_ROUTE) return "";
  if (hashQuery !== undefined) return new URLSearchParams(hashQuery).get(name)?.trim() ?? "";
  const query = new URLSearchParams(search);
  return query.get(SOCIAL_MIND_ROUTE_SCOPE) === "1" ? query.get(name)?.trim() ?? "" : "";
}

export function readSocialMindRouteParam(name: "months" | "patientId"): string {
  return typeof window === "undefined" ? "" : socialMindRouteParam(name, window.location.hash, window.location.search);
}

export function leavesSocialMindRoute(targetHref: string, currentHref: string, sessionInvalid = true): boolean {
  if (leavesSondaRoute(targetHref, currentHref, sessionInvalid)) return true;
  try {
    const target = new URL(targetHref, currentHref);
    const current = new URL(currentHref);
    const route = (url: URL) => url.hash || `#${url.pathname}`;
    if (![`#${SOCIAL_MIND_ROUTE}`, "#/pragmatica"].includes(route(target).split("?")[0])) return false;
    return (["patientId", "months"] as const).some(name =>
      socialMindRouteParam(name, route(target), target.search) !== socialMindRouteParam(name, route(current), current.search),
    );
  } catch { return false; }
}
