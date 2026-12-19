"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Cpu, Sparkles } from "lucide-react";

type NavVariant = "home" | "inner" | "auth";

const navItems = [
  { href: "/", label: "Overview" },
  { href: "/chat", label: "Command" },
  { href: "/settings", label: "Settings" },
  { href: "/help", label: "Docs" },
  { href: "/contact", label: "Contact" },
];

export default function NavBar({
  variant = "inner",
}: {
  variant?: NavVariant;
}) {
  const pathname = usePathname();

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="fixed top-0 w-full z-50 border-b border-border-1 bg-void/80 backdrop-blur-xl shadow-[0_8px_28px_-14px_color-mix(in_srgb,var(--holo)_22%,transparent)]"
    >
      <div className="max-w-7xl mx-auto px-5 h-14 flex items-center justify-between pr-44">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="relative w-8 h-8 rounded-lg border border-holo/40 bg-holo/10 flex items-center justify-center overflow-hidden group-hover:border-holo transition-colors">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 opacity-40"
              style={{
                background:
                  "conic-gradient(from 0deg, transparent, var(--holo), transparent)",
              }}
            />
            <Cpu size={16} className="text-holo relative z-10" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display font-bold text-chrome tracking-tight text-sm flex items-center gap-1">
              Sentinel<span className="text-holo">Mesh</span>
            </span>
            <span className="text-[9px] font-mono text-plasma tracking-widest uppercase">
              12-Agent Neural SRE
            </span>
          </div>
        </Link>

        {variant === "home" ? (
          <div className="flex items-center gap-1.5 text-[13px] font-sans font-medium">
            <a
              href="#constellation"
              className="px-3 py-1.5 rounded-lg text-chrome-dim hover:text-holo transition-colors hidden md:block"
            >
              Agents
            </a>
            <a
              href="#orchestration"
              className="px-3 py-1.5 rounded-lg text-chrome-dim hover:text-holo transition-colors hidden md:block"
            >
              Pipeline
            </a>
            {navItems.slice(2).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-3 py-1.5 rounded-lg text-chrome-dim hover:text-holo transition-colors hidden sm:block"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/chat"
              className="holo-shimmer futuristic-glow-hover ml-2 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-xs shadow-[0_0_20px_color-mix(in_srgb,var(--holo)_38%,transparent)] transition-all hover:scale-[1.03]"
            >
              <Sparkles size={13} />
              LAUNCH CONSOLE
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-[13px] font-sans font-medium">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative px-3 py-1.5 rounded-lg transition-colors ${
                    active ? "text-holo" : "text-chrome-dim hover:text-chrome"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-holo/10 border border-holo/30"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </motion.nav>
  );
}
