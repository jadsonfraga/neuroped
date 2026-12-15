import { createRoot } from "react-dom/client";
import { AmandaDuasFasesPreview } from "../../../../client/src/features/amanda/AmandaDuasFasesPreview";
import "../../../../client/src/index.css";
const root = document.getElementById("root");
if (!root) throw new Error("Fixture sem raiz");
createRoot(root).render(<AmandaDuasFasesPreview />);
