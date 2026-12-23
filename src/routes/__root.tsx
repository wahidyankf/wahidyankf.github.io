import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ScrollToTop, ThemeToggle } from "@/features/ui/shell";
import { siteMetadata } from "@/features/seo/core/seo";
import "@/styles.css";

/**
 * Wraps every page in the document shell: the language on the root element
 * and the theme toggle and scroll-to-top controls around the page body. The
 * start router renders this around all other routes, so anything that must
 * exist on every page belongs here rather than being repeated in each one.
 * The head scripts (the pre-paint theme script and the analytics tags) come
 * from `head()` above, which keeps them in the document head.
 *
 * @returns {ReactElement} The document shell around the page.
 * No `title` lives here: a root title would also head the 404 page, which
 * names itself in `NotFound` below. Each page declares its own.
 */
function RootComponent(): ReactElement {
  return (
    <html lang="en" className="geist-font">
      <head>
        <HeadContent />
      </head>
      <body className="root-layout flex flex-col lg:flex-row">
        <div className="body-content flex-grow">
          <div className="fixed top-4 right-4 z-50">
            <ThemeToggle />
          </div>
          <Outlet />
          <ScrollToTop />
        </div>
        <Scripts />
      </body>
    </html>
  );
}

/**
 * Renders every address the site does not have. React hoists the `<title>`
 * below into the document head; the text in the body is the built-in page's
 * own wording.
 *
 * @returns {ReactElement} The not-found page.
 */
export function NotFound(): ReactElement {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-900 p-4 text-green-400">
      <title>Page not found | Wahidyan Kresna Fridayoka</title>
      <h1 className="text-2xl font-bold text-yellow-400">404: This page could not be found.</h1>
    </main>
  );
}

/** One attribute set of a head element, keyed by its HTML attribute names. */
type HeadElement = Readonly<Record<string, string | boolean>>;

/** The head entries that every page shares. */
export interface RootHead {
  links: HeadElement[];
  meta: HeadElement[];
  scripts: HeadElement[];
}

/**
 * The head entries every page shares: the favicons, the description tags, and the pre-paint theme and analytics scripts.
 *
 * @returns {RootHead} The shared head entries.
 */
export function rootHead(): RootHead {
  return {
    links: [
      { href: "/favicon.ico", rel: "icon", sizes: "any" },
      { href: "/favicon.png", rel: "icon", type: "image/png" },
      { href: "/favicon.png", rel: "apple-touch-icon" },
    ],
    meta: [
      { charSet: "utf8" },
      { content: "width=device-width, initial-scale=1", name: "viewport" },
      { content: siteMetadata.description, name: "description" },
      { content: siteMetadata.keywords.join(", "), name: "keywords" },
      { content: siteMetadata.authors[0].name, name: "author" },
      { content: siteMetadata.creator, name: "creator" },
      { content: siteMetadata.openGraph.type, property: "og:type" },
      { content: siteMetadata.openGraph.locale, property: "og:locale" },
      { content: siteMetadata.openGraph.url, property: "og:url" },
      { content: siteMetadata.openGraph.siteName, property: "og:site_name" },
      { content: siteMetadata.openGraph.title, property: "og:title" },
      { content: siteMetadata.openGraph.description, property: "og:description" },
      { content: siteMetadata.openGraph.images[0].url, property: "og:image" },
      { content: String(siteMetadata.openGraph.images[0].width), property: "og:image:width" },
      { content: String(siteMetadata.openGraph.images[0].height), property: "og:image:height" },
      { content: siteMetadata.twitter.card, name: "twitter:card" },
      { content: siteMetadata.twitter.title, name: "twitter:title" },
      { content: siteMetadata.twitter.description, name: "twitter:description" },
      { content: siteMetadata.twitter.images[0], name: "twitter:image" },
      { content: "index, follow", name: "robots" },
    ],
    scripts: [
      {
        children: `
              (function() {
                var theme = localStorage.getItem('theme');
                if (theme === 'light') {
                  document.documentElement.classList.add('light-theme');
                }
              })();
            `,
      },
      { async: true, src: "https://www.googletagmanager.com/gtag/js?id=G-0F62KPYGM3" },
      {
        children: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-0F62KPYGM3');
            `,
      },
      {
        children: `
              (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','GTM-THSDKWSZ');
            `,
      },
    ],
  };
}

export const Route = createRootRoute({
  component: RootComponent,
  head: () => rootHead(),
  notFoundComponent: NotFound,
});
