// Writes src/routeTree.gen.ts from the routes folder by starting Vite with the project's own config. The TanStack Start
// plugin generates the route tree when the server starts, so a fresh checkout can type-check, lint, test, and build
// without a prior dev or build run. The server is closed at once; no port is opened in middleware mode.
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  configFile: "vite.config.ts",
  logLevel: "warn",
  server: { hmr: false, middlewareMode: true },
});
await server.close();
