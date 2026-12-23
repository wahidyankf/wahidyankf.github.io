import { createFileRoute } from "@tanstack/react-router";
import { serializeSitemap } from "@/features/seo/core/seo";

/**
 * The route catalogue, served as XML.
 *
 * @returns {Promise<Response>} The sitemap response.
 */
export const sitemapResponse = async (): Promise<Response> =>
  new Response(serializeSitemap(), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: sitemapResponse,
    },
  },
});
