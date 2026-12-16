import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/index";

const { gameMounted } = vi.hoisted(() => ({ gameMounted: vi.fn() }));
vi.mock("@/genova/App", () => ({ default: gameMounted }));

afterEach(() => {
  cleanup();
  gameMounted.mockClear();
});

describe("Retired game entry point", () => {
  it("does not initialize the game or its media on the home page", () => {
    const Page = Route.options.component;
    if (!Page) throw new Error("Missing home page");
    const { container } = render(<Page />);

    expect(gameMounted).not.toHaveBeenCalled();
    expect(container.querySelector("canvas, video, audio")).toBeNull();
  });
});