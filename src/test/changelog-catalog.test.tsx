import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { ChangelogModal } from "@/genova/components/ChangelogModal";
import { StartSettingsModal } from "@/genova/components/StartSettingsModal";
import { StartScreen } from "@/genova/components/StartScreen";

beforeAll(() => {
  // jsdom cannot play media: give the elements a stub that resolves like a browser.
  HTMLMediaElement.prototype.play = function () {
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function () {};
});

afterEach(() => {
  cleanup();
});

const MULTIPLAYER_NOVELTY = "Modo multiplayer por WI-FI e Dados Móveis.";

describe("Changelog catalog", () => {
  it("lists version 1.1.0 with the multiplayer novelty above version 1.0.0", () => {
    render(<ChangelogModal isOpen onClose={() => {}} />);

    const latest = screen.getByText("Versão 1.1.0");
    const previous = screen.getByText("Versão 1.0.0");
    expect(screen.getByText(MULTIPLAYER_NOVELTY)).toBeTruthy();
    expect(screen.getByText("Nenhuma novidade registrada.")).toBeTruthy();
    // Newest release first: 1.1.0 must precede 1.0.0 in the catalog.
    expect(
      latest.compareDocumentPosition(previous) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("lists version 1.1.0.1 with local saving above version 1.1.0", () => {
    render(<ChangelogModal isOpen onClose={() => {}} />);
    const newest = screen.getByText("Versão 1.1.0.1");
    expect(screen.getByText("Salvamento local habilitado.")).toBeTruthy();
    expect(
      newest.compareDocumentPosition(screen.getByText("Versão 1.1.0")) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("lists version 1.1.0.2 with the spectator board novelty above version 1.1.0.1", () => {
    render(<ChangelogModal isOpen onClose={() => {}} />);
    const newest = screen.getByText("Versão 1.1.0.2");
    expect(
      screen.getByText(
        "Você agora consegue ver o tabuleiro enquanto seu amigo joga, no modo multiplayer."
      )
    ).toBeTruthy();
    expect(
      newest.compareDocumentPosition(screen.getByText("Versão 1.1.0.1")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("shows the newest version and novelty count in the settings entry", () => {
    render(
      <StartSettingsModal
        isOpen
        onClose={() => {}}
        themePreference="light"
        onChangeTheme={() => {}}
        mobileMenuPosition="center"
        onChangeMobileMenuPosition={() => {}}
        isMuted={false}
        onToggleMuted={() => {}}
        autoRestart={true}
        onToggleAutoRestart={() => {}}
        onOpenChangelog={() => {}}
      />
    );

    expect(screen.getByText("Novidades (5) · v1.1.1.0")).toBeTruthy();
  });

  it("shows v1.1.1.0 on the start screen footer", () => {
    render(
      <StartScreen
        onStartGame={() => {}}
        onOpenRules={() => {}}
        onOpenChangelog={() => {}}
      />
    );

    // Desktop and mobile layouts each carry the footer label.
    expect(screen.getAllByText("v1.1.1.0").length).toBeGreaterThan(0);
  });
});
