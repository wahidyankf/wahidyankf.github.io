import { createFileRoute } from "@tanstack/react-router";
import { serializeRobots } from "@/features/seo/core/seo";

/**
 * The crawler directives, served as plain text.
 *
 * @returns {Promise<Response>} The robots response.
 */
export const robotsResponse = async (): Promise<Response> =>
  new Response(serializeRobots(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: robotsResponse,
    },
  },
});
