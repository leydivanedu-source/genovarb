import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StartScreen } from "@/genova/components/StartScreen";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Start screen discontinuation notice", () => {
  it("keeps the warning out of the menu, since it now comes right after the credits", () => {
    render(
      <StartScreen
        onStartGame={vi.fn()}
        onOpenRules={vi.fn()}
        onOpenChangelog={vi.fn()}
      />
    );

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
