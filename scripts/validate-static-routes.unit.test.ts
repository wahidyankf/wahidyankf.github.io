import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { publicRoutes } from "./static-routes.ts";
import { runValidateStaticRoutes } from "./validate-static-routes.ts";
import type { OutputFileSystem } from "./validate-static-routes.ts";

const APP_ROOT = "/app";

// A line sink: a mock that records each line the validator writes.
const sink = (): Mock<(line: string) => void> => vi.fn<(line: string) => void>();

// The filesystem the validator reads, with each read recorded by a mock.
interface FakeFs extends OutputFileSystem {
  readonly existsSync: Mock<(path: string) => boolean>;
  readonly readFileSync: Mock<(path: string, encoding: "utf-8") => string>;
}

// A fake filesystem over a map of absolute paths to file contents.
function fakeFs(files: Readonly<Record<string, string>>): FakeFs {
  const contents = new Map(Object.entries(files));
  return {
    existsSync: vi.fn<(path: string) => boolean>((path) => contents.has(path)),
    readFileSync: vi.fn<(path: string, encoding: "utf-8") => string>((path) => {
      const text = contents.get(path);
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
    const out = sink();
    const err = sink();
    const code = runValidateStaticRoutes([], APP_ROOT, fakeFs(completeBuild("/app/.output/public")), out, err);
    expect(code).toBe(0);
    expect(out).toHaveBeenCalledWith(
      `Verified static build output for ${publicRoutes.map((route) => route.path).join(", ")}.`,
    );
    expect(err).not.toHaveBeenCalled();
  });

  it("validates the directory named by the first argument", () => {
    const fs = fakeFs(completeBuild("/custom/out"));
    expect(runValidateStaticRoutes(["/custom/out"], APP_ROOT, fs, sink(), sink())).toBe(0);
    expect(fs.existsSync).toHaveBeenCalledWith("/custom/out/index.html");
  });

  it("names a missing route and exits 1", () => {
    const out = sink();
    const err = sink();
    const files = completeBuild("/app/.output/public");
    delete files["/app/.output/public/cv/index.html"];
    expect(runValidateStaticRoutes([], APP_ROOT, fakeFs(files), out, err)).toBe(1);
    expect(err).toHaveBeenCalledWith("static build output is missing static route(s): cv/index.html");
    expect(out).not.toHaveBeenCalled();
  });

  it("names a route rendered without its expected content and exits 1", () => {
    const err = sink();
    const files = completeBuild("/app/.output/public");
    files["/app/.output/public/index.html"] = "<html>empty</html>";
    expect(runValidateStaticRoutes([], APP_ROOT, fakeFs(files), sink(), err)).toBe(1);
    expect(err).toHaveBeenCalledWith("static route(s) rendered without their expected content: index.html");
  });
});
