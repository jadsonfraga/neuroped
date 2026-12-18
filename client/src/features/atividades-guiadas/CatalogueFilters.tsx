import { createContext, useContext, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { getAuthSessionEpoch } from "@/lib/authClient";

type Filters = {
  age: string;
  setAge: (age: string) => void;
  group: string;
  setGroup: (group: string) => void;
};

const CatalogueFilters = createContext<Filters | null>(null);

export function GuidedCatalogueFilterScope({ children }: { children: ReactNode }) {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId } = useClinic();
  const scope = JSON.stringify([user?.id, user?.role, accessMode, isAuthenticated, activeClinicId, getAuthSessionEpoch()]);
  return <FilterState key={scope}>{children}</FilterState>;
}

function FilterState({ children }: { children: ReactNode }) {
  const [age, setAge] = useState("");
  const [group, setGroup] = useState("");
  return <CatalogueFilters.Provider value={{ age, setAge, group, setGroup }}>{children}</CatalogueFilters.Provider>;
}

export function useGuidedCatalogueFilters() {
  const filters = useContext(CatalogueFilters);
  if (!filters) throw new Error("Filtro fora do catálogo de atividades");
  return filters;
}
