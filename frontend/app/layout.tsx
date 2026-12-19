import type { Metadata } from "next";
import {
  IBM_Plex_Sans,
  Inter,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import ProfileMenu from "./components/ProfileMenu";
import AmbientBackdrop from "./components/AmbientBackdrop";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-chat",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "SentinelMesh — Autonomous Multi-Agent SRE Command Platform",
  description:
    "12 specialist AI agents + central orchestrator for real-time cloud incident triage, Neo4j blast-radius graphs, root cause discovery, and remediation.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${plusJakarta.variable} ${inter.variable} ${ibmPlexSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-void font-sans text-[15px] leading-relaxed text-chrome antialiased selection:bg-holo/20 selection:text-holo">
        <AmbientBackdrop />
        <ProfileMenu />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
