import type { Metadata } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import ProfileMenu from "./components/ProfileMenu";
import AmbientBackdrop from "./components/AmbientBackdrop";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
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
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-void text-chrome antialiased selection:bg-holo/20 selection:text-holo">
        <AmbientBackdrop />
        <ProfileMenu />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
