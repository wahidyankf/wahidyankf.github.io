import type { ReactElement } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PersonalProjectsContent } from "@/features/personal-projects/shell/personal-projects-content";
import { routeMetadata } from "@/features/seo/core/seo";

/**
 * Renders the `/personal-projects` route. As with the other route files here,
 * the page is a binding point for the router and the content it shows lives
 * in `PersonalProjectsContent`.
 *
 * @returns {ReactElement} The personal projects page element.
 */
function Projects(): ReactElement {
  return <PersonalProjectsContent />;
}

export const Route = createFileRoute("/personal-projects")({
  component: Projects,
  head: () => ({
    meta: [
      { title: routeMetadata["/personal-projects"].title },
      { content: routeMetadata["/personal-projects"].description, name: "description" },
    ],
  }),
});
