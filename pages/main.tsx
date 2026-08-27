import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GameShell } from "@/components/game-shell";
import "../src/styles.css";

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <GameShell />
  </StrictMode>,
);
