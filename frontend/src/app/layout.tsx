import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AssistantDock } from "@/components/assistant/dock";
import { CommandBar } from "@/components/fx/command-bar";
import { CrystalCursor } from "@/components/fx/cursor";
import { Warp } from "@/components/fx/warp";
import { Footer } from "@/components/layout/footer";
import { Nav } from "@/components/layout/nav";
import { Providers } from "@/components/layout/providers";
import { profile, projects } from "@/lib/content";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const display = localFont({ src: "../fonts/space-grotesk-latin-wght-normal.woff2", variable: "--font-space-grotesk", weight: "300 700" });
const inter = localFont({ src: "../fonts/inter-latin-wght-normal.woff2", variable: "--font-inter", weight: "100 900" });
const mono = localFont({ src: "../fonts/jetbrains-mono-latin-wght-normal.woff2", variable: "--font-jetbrains-mono", weight: "100 800", preload: false });

const title = `${profile.name}, ${profile.roles[0]}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${title} | Bitfolio`, template: `%s | ${profile.name}` },
  description: profile.bio,
  alternates: { canonical: "/" },
  authors: [{ name: profile.name, url: siteUrl }],
  openGraph: { title, description: profile.bio, url: "/", siteName: "Bitfolio", type: "website", locale: "en" },
  twitter: { card: "summary_large_image", title, description: profile.bio },
};
export const viewport: Viewport = { themeColor: "#08090d", colorScheme: "dark light" };

// Runs before first paint, so a saved light theme never flashes dark.
const themeScript = `try{if(localStorage.getItem("theme")==="light")document.documentElement.dataset.theme="light"}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="fixed top-3 left-3 z-[60] -translate-y-24 rounded-full bg-action px-5 py-2.5 text-white focus:translate-y-0">Skip to content</a>
        <Providers>
          <Nav resumeHref={profile.resumePdf ?? "/resume"} resumeIsFile={profile.resumePdf !== null} />
          <main id="main" tabIndex={-1} className="outline-none">{children}</main>
          <Footer />
          <AssistantDock />
          <CommandBar
            data={{
              email: profile.contact.email, github: profile.contact.github, linkedin: profile.contact.linkedin,
              resume: profile.resumePdf ?? "/resume", resumeIsFile: profile.resumePdf !== null,
              projects: projects.map(({ slug, name, demoUrl }) => ({ slug, name, demoUrl })),
            }}
          />
          <Warp />
          <CrystalCursor />
        </Providers>
      </body>
    </html>
  );
}
