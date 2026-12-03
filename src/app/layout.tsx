import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { profile, repoUrl } from "@/content/profile";
import { stripInline } from "@/lib/inline";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display", axes: ["opsz", "SOFT"], display: "swap" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

const description = stripInline(profile.summary).split(";")[0] ?? profile.headline;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${profile.name}: ${profile.role}`, template: `%s · ${profile.name}` },
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: profile.name, title: profile.name, description, url: "/" },
  twitter: { card: "summary_large_image", title: profile.name, description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#16181f" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="masthead">
          <Link href="/" className="wordmark">{profile.name}</Link>
          <nav aria-label="Primary">
            <ul>
              <li><Link href="/#work">Work</Link></li>
              <li><Link href="/#projects">Projects</Link></li>
              <li><Link href="/#stack">Stack</Link></li>
              <li><Link href="/#contact">Contact</Link></li>
            </ul>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="footer">
          <p>© {new Date().getFullYear()} {profile.name}</p>
          <p>
            <a href={profile.links.github}>GitHub</a>
            <a href={profile.links.linkedin}>LinkedIn</a>
            <a href={repoUrl("jeffma8888")}>Site source</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
