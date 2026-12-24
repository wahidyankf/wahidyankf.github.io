import type { ReactElement } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CvContent } from "@/features/cv/shell/cv-content";
import { routeMetadata } from "@/features/seo/core/seo";

/**
 * Renders the `/cv` route. The file-based router binds this file to that
 * path, so the export name is what the framework reads and not something a
 * caller ever writes. The page holds no logic of its own: everything the CV
 * shows lives in `CvContent`, which can be rendered without a route around it.
 *
 * @returns {ReactElement} The CV page element.
 */
function CV(): ReactElement {
  return <CvContent />;
}

export const Route = createFileRoute("/cv")({
  component: CV,
  head: () => ({
    meta: [{ title: routeMetadata["/cv"].title }, { content: routeMetadata["/cv"].description, name: "description" }],
  }),
});
