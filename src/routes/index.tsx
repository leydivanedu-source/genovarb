import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import App from "@/genova/App";
import { BoardErrorBoundary } from "@/genova/components/BoardErrorBoundary";
import { applyThemePreference, getStoredThemePreference } from "@/genova/utils/uiPreferences";

export const Route = createFileRoute("/")({
  // The 3D board (three.js), WebGL checks and saved preferences need the browser.
  ssr: false,
  head: () => ({
    meta: [
      { title: "GENOVA — Jogo de Tabuleiro 3D" },
      { name: "description", content: "Jogo de estratégia empresarial em tabuleiro 3D: circuito de 40 casas, 12 empresas, cartas corporativas e placar ao vivo." },
      { property: "og:title", content: "GENOVA — Jogo de Tabuleiro 3D" },
      { property: "og:description", content: "Jogo de estratégia empresarial em tabuleiro 3D com empresas, cartas e placar ao vivo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    applyThemePreference(getStoredThemePreference());
  }, []);
  return (
    <BoardErrorBoundary title="Erro inesperado no GENOVA">
      <App />
    </BoardErrorBoundary>
  );
}
