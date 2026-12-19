"use client";

import Link from "next/link";
import { Cpu } from "lucide-react";

export default function PageFooter() {
  return (
    <footer className="border-t border-border-1 bg-void/70 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] font-sans text-chrome-dim">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Cpu size={14} className="text-holo" />
            <span className="font-display font-semibold text-chrome">
              Sentinel<span className="text-holo">Mesh</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-plasma/30 bg-plasma/10 font-mono text-plasma text-[10px]">
            <span className="w-1.5 h-1.5 rounded-full bg-plasma animate-pulse" />
            12 AGENTS ARMED
          </span>
        </div>

        <div className="flex items-center gap-5">
          <Link href="/chat" className="hover:text-holo transition-colors">
            Console
          </Link>
          <Link href="/settings" className="hover:text-holo transition-colors">
            Settings
          </Link>
          <Link href="/help" className="hover:text-holo transition-colors">
            Help
          </Link>
          <Link href="/contact" className="hover:text-holo transition-colors">
            Contact
          </Link>
        </div>
      </div>
    </footer>
  );
}
