import { createRoot } from "react-dom/client";
import { Dashboard } from "../../dashboard/Dashboard.tsx";

const el = document.getElementById("root");
if (el) createRoot(el).render(<Dashboard />);
