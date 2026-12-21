import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

const raizHtml = document.documentElement;
const mq = window.matchMedia("(prefers-color-scheme: dark)");
function sincronizarTema(): void {
  const tema = raizHtml.dataset.theme;
  raizHtml.classList.toggle("dark", tema === "dark" || (tema !== "light" && mq.matches));
}
sincronizarTema();
mq.addEventListener("change", sincronizarTema);
new MutationObserver(sincronizarTema).observe(raizHtml, { attributes: true, attributeFilter: ["data-theme"] });

const raiz = document.getElementById("root");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
