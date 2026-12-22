import type { Metadata } from "next";

// A page that sets its own openGraph block loses the shared image, so it is named here.
const images = ["/opengraph-image"];

/** Page metadata with a canonical URL and matching social tags. */
export const pageMetadata = (title: string, description: string, path: string): Metadata => ({
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, type: "website", siteName: "Bitfolio", images },
  twitter: { card: "summary_large_image", title, description, images },
});
