import { MessagesSquare } from "lucide-react";
import { Link } from "wouter";
import {
  SOCIAL_MIND_DIRECT_MIN_MONTHS,
  SOCIAL_MIND_MAX_MONTHS,
  SOCIAL_MIND_MIN_MONTHS,
  isSocialMindAge,
} from "@shared/social-mind-contract";
import { FilterRecommendationLinkCard } from "@/components/FilterRecommendationLinkCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import {
  SOCIAL_MIND_ROUTE,
  SOCIAL_MIND_TITLE,
  socialMindHref,
  type SocialMindDiscoveryMode,
} from "@/data/socialMindDiscovery";
import { hasConfiguredMasterPin, isMasterPinUnlocked } from "@/lib/masterPin";
import { canRenderNavigationItem } from "@/security/routeGuardPolicy";

const observationAge = `${SOCIAL_MIND_MIN_MONTHS}–${SOCIAL_MIND_DIRECT_MIN_MONTHS - 1} meses`;
const directAge = `${SOCIAL_MIND_DIRECT_MIN_MONTHS}–${SOCIAL_MIND_MAX_MONTHS} meses`;
const descriptions: Record<SocialMindDiscoveryMode, string> = {
  observation: `Observação mediada da comunicação social com objetos reais · ${observationAge}.`,
  direct: `Tarefas diretas de pragmática e teoria da mente · ${directAge}.`,
  both: `Pragmática e teoria da mente. Observação mediada aos ${observationAge} e tarefas diretas dos ${directAge}.`,
};

export function SocialMindEntry({ months, patientId, mode, compact = false }: {
  months?: number | null;
  patientId?: string;
  mode?: SocialMindDiscoveryMode;
  compact?: boolean;
}) {
  const { accessMode, isAuthenticated, isLoading, user } = useAuth();
  const canOpen = canRenderNavigationItem({
    path: SOCIAL_MIND_ROUTE,
    accessMode,
    isAuthenticated,
    isLoading,
    userRole: user?.role,
    localPinConfigured: accessMode === "local" && hasConfiguredMasterPin(),
    localPinUnlocked: accessMode === "local" && isMasterPinUnlocked(),
  });
  if (!canOpen || (months != null && !isSocialMindAge(months))) return null;

  const href = socialMindHref(months, patientId);
  if (compact) return (
    <Button asChild variant="outline">
      <Link href={href} data-testid="social-mind-entry">
        <MessagesSquare aria-hidden="true" /> {SOCIAL_MIND_TITLE}
      </Link>
    </Button>
  );

  const resolvedMode = months == null
    ? mode ?? "both"
    : months < SOCIAL_MIND_DIRECT_MIN_MONTHS ? "observation" : "direct";
  return (
    <FilterRecommendationLinkCard
      href={href}
      title={SOCIAL_MIND_TITLE}
      description={descriptions[resolvedMode]}
      eyebrow="Instrumento observacional autoral"
      icon={<MessagesSquare className="h-5 w-5" />}
      badges={[{ label: "Em desenvolvimento · sem validação psicométrica" }]}
      testId="social-mind-entry"
    />
  );
}
