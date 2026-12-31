import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/app/App";
import { registerPwa } from "@/pwa";
import "@/styles/index.css";

registerPwa();

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
