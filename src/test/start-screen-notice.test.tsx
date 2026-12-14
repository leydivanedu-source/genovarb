import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StartScreen } from "@/genova/components/StartScreen";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Start screen discontinuation notice", () => {
  it("shows the discontinuation date above the menu", () => {
    render(
      <StartScreen
        onStartGame={vi.fn()}
        onOpenRules={vi.fn()}
        onOpenChangelog={vi.fn()}
      />
    );

    // The desktop panel and the mobile column are both in the document; only one
    // is shown at a time, but the notice has to be present in both.
    const notices = screen.getAllByRole("alert");
    expect(notices.length).toBeGreaterThan(0);
    notices.forEach((notice) => {
      expect(notice.textContent).toContain("16 de dezembro de 2026");
    });
  });
});
