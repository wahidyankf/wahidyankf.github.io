import { describe, expect, it, vi } from "vitest";
import { publicRoutes } from "./static-routes.ts";
import { runValidateStaticRoutes } from "./validate-static-routes.ts";

const APP_ROOT = "/app";

// A fake filesystem over a map of absolute paths to file contents.
function fakeFs(files: Record<string, string>) {
  return {
    existsSync: vi.fn((path: string) => path in files),
    readFileSync: vi.fn((path: string) => {
      const text = files[path];
      if (text === undefined) {
        throw new Error(`ENOENT: ${path}`);
      }
      return text;
    }),
  };
}

// Every route written under the default output directory, each carrying its marker.
function completeBuild(root: string): Record<string, string> {
  return Object.fromEntries(publicRoutes.map((route) => [`${root}/${route.path}`, route.marker]));
}

describe("runValidateStaticRoutes", () => {
  it("reports what it verified and exits 0 for a complete build", () => {
    const out = vi.fn();
    const err = vi.fn();
    const code = runValidateStaticRoutes([], APP_ROOT, fakeFs(completeBuild("/app/.output/public")), out, err);
    expect(code).toBe(0);
    expect(out).toHaveBeenCalledWith(
      `Verified static build output for ${publicRoutes.map((route) => route.path).join(", ")}.`,
    );
    expect(err).not.toHaveBeenCalled();
  });

  it("validates the directory named by the first argument", () => {
    const out = vi.fn();
    const fs = fakeFs(completeBuild("/custom/out"));
    expect(runValidateStaticRoutes(["/custom/out"], APP_ROOT, fs, out, vi.fn())).toBe(0);
    expect(fs.existsSync).toHaveBeenCalledWith("/custom/out/index.html");
  });

  it("names a missing route and exits 1", () => {
    const out = vi.fn();
    const err = vi.fn();
    const files = completeBuild("/app/.output/public");
    delete files["/app/.output/public/cv/index.html"];
    expect(runValidateStaticRoutes([], APP_ROOT, fakeFs(files), out, err)).toBe(1);
    expect(err).toHaveBeenCalledWith("static build output is missing static route(s): cv/index.html");
    expect(out).not.toHaveBeenCalled();
  });

  it("names a route rendered without its expected content and exits 1", () => {
    const err = vi.fn();
    const files = completeBuild("/app/.output/public");
    files["/app/.output/public/index.html"] = "<html>empty</html>";
    expect(runValidateStaticRoutes([], APP_ROOT, fakeFs(files), vi.fn(), err)).toBe(1);
    expect(err).toHaveBeenCalledWith("static route(s) rendered without their expected content: index.html");
  });
});
