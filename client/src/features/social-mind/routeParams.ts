import { SOCIAL_MIND_ROUTE, SOCIAL_MIND_ROUTE_SCOPE } from "@/data/socialMindDiscovery";
import { leavesSondaRoute } from "@/lib/sondaDezQuality";

export function socialMindRouteParam(name: "months" | "patientId" | "focus", hash: string, search: string): string {
  const [path, hashQuery] = hash.replace(/^#/, "").split("?");
  if (path !== SOCIAL_MIND_ROUTE) return "";
  if (hashQuery !== undefined) return new URLSearchParams(hashQuery).get(name)?.trim() ?? "";
  const query = new URLSearchParams(search);
  return query.get(SOCIAL_MIND_ROUTE_SCOPE) === "1" ? query.get(name)?.trim() ?? "" : "";
}

export function readSocialMindRouteParam(name: "months" | "patientId" | "focus"): string {
  return typeof window === "undefined" ? "" : socialMindRouteParam(name, window.location.hash, window.location.search);
}

export function leavesSocialMindRoute(targetHref: string, currentHref: string, sessionInvalid = true): boolean {
  if (leavesSondaRoute(targetHref, currentHref, sessionInvalid)) return true;
  try {
    const target = new URL(targetHref, currentHref);
    const current = new URL(currentHref);
    const route = (url: URL) => url.hash || `#${url.pathname}`;
    if (route(target).split("?")[0] !== `#${SOCIAL_MIND_ROUTE}`) return false;
    return (["patientId", "months", "focus"] as const).some(name =>
      socialMindRouteParam(name, route(target), target.search) !== socialMindRouteParam(name, route(current), current.search),
    );
  } catch { return false; }
}
