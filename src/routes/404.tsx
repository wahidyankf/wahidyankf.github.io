import type { ReactElement } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "./__root";
import { routeMetadata } from "@/features/seo/core/seo";

/**
 * Renders the not-found content as a prerenderable page. The build writes
 * this route out as `404.html` (see `vite.config.ts`), which is the
 * document GitHub Pages serves for every unknown path. Client-side
 * navigation to an unknown route renders the same content through the root
 * route's `notFoundComponent` instead, so both paths share `NotFound`.
 *
 * @returns {ReactElement} The not-found page element.
 */
function Missing(): ReactElement {
  return <NotFound />;
}

/**
 * The head of the fallback document: its title, and no other page's.
 *
 * @returns {{ meta: { title: string }[] }} The head entries.
 */
export function notFoundHead(): { meta: { title: string }[] } {
  return {
    meta: [{ title: routeMetadata.notFound.title }],
  };
}

export const Route = createFileRoute("/404")({
  component: Missing,
  head: () => notFoundHead(),
});
