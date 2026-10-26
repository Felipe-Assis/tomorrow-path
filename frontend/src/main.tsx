import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Ordem do MASTER §2: tokens → fontes → base; cada componente traz o próprio CSS.
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./styles/base.css";
import App from "./app/App";
import { applyTheme, readTheme } from "./app/theme";

applyTheme(readTheme());
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
