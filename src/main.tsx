import { createRoot } from "react-dom/client";
import MechanismLab from "./lab";
import "./global.css";
import "./mechanisms.css";

const root = document.getElementById("root");
const initialRealEvent = new URLSearchParams(window.location.search).get("event") !== "demo";

if (!root) throw new Error("The demo container is missing.");
createRoot(root).render(<MechanismLab initialRealEvent={initialRealEvent} />);
