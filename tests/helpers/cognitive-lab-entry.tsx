/** Isolated component harness; synthetic data only; never a production route. */
import { createRoot } from "react-dom/client";
import { AuthProvider } from "../../client/src/contexts/AuthContext";
import { FunctionalLab } from "../../client/src/features/cognitive-lab/FunctionalLab";
import { queryClient } from "../../client/src/lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <main className="mx-auto max-w-5xl p-4">
        <p className="mb-4 rounded-xl border p-3 font-semibold">
          Bancada sintética · sem pacientes reais · não é ambiente clínico
        </p>
        <FunctionalLab
          clinicId="clinic-sintetica-alfa"
          patientId="paciente-sintetico-alfa"
          birthDate="2017-04-12"
          canReview={true}
        />
      </main>
    </AuthProvider>
  </QueryClientProvider>,
);
