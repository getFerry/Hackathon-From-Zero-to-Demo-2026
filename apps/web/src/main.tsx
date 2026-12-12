import "./index.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Health } from "./components/Health";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Health />
  </StrictMode>,
);
