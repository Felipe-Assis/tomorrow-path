import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Ordem do MASTER §2: tokens → fontes → base; cada componente traz o próprio CSS.
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./styles/base.css";
import App from "./app/App";
import { applyTheme, readTheme } from "./app/theme";

applyTheme(readTheme());
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // A instalação é opcional; sua falha não impede o uso online do app.
  void navigator.serviceWorker.register("/sw.js", { type: "module", scope: "/", updateViaCache: "none" }).catch(() => {});
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
