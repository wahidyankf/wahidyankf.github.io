import type { ReactElement } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { HomeContent } from "@/features/home/shell/home-content";
import { routeMetadata } from "@/features/seo/core/seo";

/**
 * Renders the site root. The page delegates to `HomeContent` so the rendering
 * logic stays in a component that can be exercised without a route around it.
 *
 * @returns {ReactElement} The home page element.
 */
function Home(): ReactElement {
  return <HomeContent />;
}

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [{ title: routeMetadata["/"].title }],
  }),
});
