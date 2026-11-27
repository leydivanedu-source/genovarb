import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { OpeningVideoSplash } from "@/genova/components/OpeningVideoSplash";
import creditsThemeAsset from "@/assets/credits-theme.mp3.asset.json";

const DEVELOPERS = [
  "Leydivan Calheira da Silva Vieira",
  "Gabriel Florido Correia",
  "Kevin Gomes Ribeiro Cantanhede",
  "Jhennifer Regina Maciel da Silva",
  "Guilherme Marinho Nogueira Camara",
  "João Lucas Martins Melo da Costa",
  "Marcos Kalleby da Silva Rodrigues Pereira",
];

beforeAll(() => {
  // jsdom cannot play media: give the elements a stub that resolves like a browser.
  HTMLMediaElement.prototype.play = function () {
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function () {};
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
});
