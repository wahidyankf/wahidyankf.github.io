import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const close = vi.fn<() => Promise<void>>(async (): Promise<void> => undefined);
  const createServer = vi.fn<() => Promise<{ close: () => Promise<void> }>>(async () => ({ close }));
  return { close, createServer };
});

vi.mock("vite", () => ({ createServer: mocks.createServer }));

describe("route tree generator", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("starts Vite with the project config in middleware mode and closes the server at once", async () => {
    await import("./generate-route-tree.ts");
    expect(mocks.createServer).toHaveBeenCalledWith(
      expect.objectContaining({ configFile: "vite.config.ts", server: { hmr: false, middlewareMode: true } }),
    );
    expect(mocks.close).toHaveBeenCalledTimes(1);
  });
});
