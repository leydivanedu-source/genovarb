import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { OpeningVideoSplash } from "@/genova/components/OpeningVideoSplash";
import creditsThemeAsset from "@/assets/credits-theme.mp3.asset.json";
import { sounds } from "@/genova/audio/soundEffects";

const DEVELOPERS = [
  "Leydivan Calheira da Silva Vieira",
  "Gabriel Florido Correia",
  "Kevin Gomes Ribeiro Cantanhede",
  "Jhennifer Regina Maciel da Silva",
  "Guilherme Marinho Nogueira Camara",
  "João Lucas Martins Melo da Costa",
  "Marcos Kalleby da Silva Rodrigues Pereira",
].sort((a, b) => a.localeCompare(b, "pt-BR"));

beforeAll(() => {
  // jsdom cannot play media: give the elements a stub that resolves like a browser.
  HTMLMediaElement.prototype.play = function () {
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function () {};
});

afterEach(() => {
  cleanup();
  sounds.setMuted(false);
  sounds.setAutoRestart(true);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Sound preference", () => {
  it("starts audible on first visit and remembers a muted choice", () => {
    localStorage.clear();
    expect(localStorage.getItem("genova_sound_muted")).toBeNull();
    sounds.setMuted(true);
    expect(localStorage.getItem("genova_sound_muted")).toBe("1");
    sounds.setMuted(false);
    expect(localStorage.getItem("genova_sound_muted")).toBe("0");
  });
});

describe("Credits screen after the opening", () => {
  it("shows the seven developer names and the audible credits soundtrack", () => {
    const onComplete = vi.fn();
    render(<OpeningVideoSplash isOpen onComplete={onComplete} />);

    // Skip the opening video -> the credits take over.
    fireEvent.click(screen.getByRole("button", { name: /Pular/i }));

    const names = screen.getAllByRole("listitem");
    expect(names).toHaveLength(7);
    expect(names.map((item) => item.textContent)).toEqual(DEVELOPERS);

    const audio = document.querySelector("audio") as HTMLAudioElement;
    expect(audio.getAttribute("src")).toBe(creditsThemeAsset.url);
    // A browser-blocked autoplay must not leave the soundtrack silent.
    expect(audio.muted).toBe(false);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("continues the same track after the 10-second credits and stops on game entry", () => {
    vi.useFakeTimers();
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause");
    const onComplete = vi.fn();
    const { rerender, container } = render(<OpeningVideoSplash isOpen onComplete={onComplete} />);
    fireEvent.click(screen.getByRole("button", { name: /Pular/i }));
    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Missing soundtrack");
    audio.currentTime = 9;
    pause.mockClear();
    act(() => { vi.advanceTimersByTime(10_900); });
    // The credits now end on the discontinuation warning, not on the menu.
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("16 de dezembro de 2026");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
      vi.advanceTimersByTime(900);
    });
    expect(onComplete).toHaveBeenCalledOnce();
    // Advancing past the warning stops the opening video; the soundtrack must survive.
    pause.mockClear();
    rerender(<OpeningVideoSplash isOpen={false} onComplete={onComplete} />);
    expect(container.querySelector("audio")).toBe(audio);
    expect(audio.currentTime).toBe(9);
    expect(pause).not.toHaveBeenCalled();
    expect(audio.loop).toBe(true);
    act(() => { vi.advanceTimersByTime(120_000); });
    expect(pause).not.toHaveBeenCalled();
    rerender(<OpeningVideoSplash isOpen={false} isMenuActive={false} onComplete={onComplete} />);
    expect(pause).toHaveBeenCalledOnce();
  });

  it("does not stop the track when credits are skipped and follows menu sound settings", () => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause");
    const onComplete = vi.fn();
    const { rerender, container } = render(<OpeningVideoSplash isOpen onComplete={onComplete} />);
    fireEvent.click(screen.getByRole("button", { name: /Pular/i }));
    fireEvent.click(screen.getByRole("button", { name: /Pular/i }));
    pause.mockClear();
    rerender(<OpeningVideoSplash isOpen={false} onComplete={onComplete} />);
    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Missing soundtrack");
    expect(pause).not.toHaveBeenCalled();
    act(() => sounds.setMuted(true));
    expect(audio.muted).toBe(true);
    act(() => sounds.setMuted(false));
    expect(audio.muted).toBe(false);
  });

  it("restarts the track on its own while auto-restart is on and stops when it is off", () => {
    localStorage.clear();
    sounds.setAutoRestart(true);
    const { container } = render(<OpeningVideoSplash isOpen onComplete={vi.fn()} />);
    const audio = container.querySelector("audio");
    if (!audio) throw new Error("Missing soundtrack");
    expect(audio.loop).toBe(true);
    expect(localStorage.getItem("genova_music_auto_restart")).toBe("1");

    act(() => sounds.setAutoRestart(false));
    expect(audio.loop).toBe(false);
    expect(localStorage.getItem("genova_music_auto_restart")).toBe("0");
  });

  it("shows the discontinuation notice after the credits, before the menu", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    render(<OpeningVideoSplash isOpen onComplete={onComplete} />);

    // The warning is not shown during the opening video or the credits.
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Pular/i }));
    expect(screen.queryByRole("alert")).toBeNull();

    act(() => { vi.advanceTimersByTime(10_100); });
    const notice = screen.getByRole("alert");
    expect(notice.textContent).toContain("16 de dezembro de 2026");
    expect(notice.textContent).toContain("O modo online pode apresentar falhas.");
    expect(notice.textContent).toContain("O código será disponibilizado no GitHub ou no Drive.");
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Continuar/i }));
      vi.advanceTimersByTime(900);
    });
    expect(onComplete).toHaveBeenCalledOnce();
  });
});
