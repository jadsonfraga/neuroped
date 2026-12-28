import "../../../client/src/styles/tokens.css";
import { createRoot } from "react-dom/client";
import { brincamenteEnabled, type BrincaSession } from "../../../shared/brincamente";
import { BrincaMente } from "../../../client/src/components/family/BrincaMente";

const params = new URLSearchParams(location.search);
let tries = 0;
const fixture = window as Window & { brincamenteSyntheticSession?: BrincaSession };

createRoot(document.getElementById("root")!).render(
  <main style={{ maxWidth: 640, margin: "0 auto", padding: 12 }}>
    <p>Demonstração sintética · sem transmissão de dados</p>
    <BrincaMente
      enabled={brincamenteEnabled({ BRINCAMENTE_ENABLED: params.get("enabled") ?? undefined })}
      ageMonths={63}
      releasedIds={["lembra-duas", "nao-existe", "letras-e-numeros-escolhas"]}
      onSave={async session => {
        tries += 1;
        if (params.has("failOnce") && tries === 1) throw new Error("Falha sintética.");
        fixture.brincamenteSyntheticSession = session;
      }}
    />
  </main>,
);
