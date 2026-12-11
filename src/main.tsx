import { createRoot } from "react-dom/client";
import MechanismLab from "./lab";
import { LanguageProvider } from "./i18n";
import "./global.css";
import "./mechanisms.css";

const root = document.getElementById("root");
if (!root) throw new Error("The demo container is missing.");
createRoot(root).render(<LanguageProvider><MechanismLab /></LanguageProvider>);
