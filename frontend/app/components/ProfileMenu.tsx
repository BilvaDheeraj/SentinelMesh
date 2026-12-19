"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  LogIn,
  LogOut,
  Moon,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { clearTokens, getAccessToken } from "../lib/apis";

export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const router = useRouter();

  useEffect(() => {
    function syncAuth() {
      setAuthed(Boolean(getAccessToken()));
    }
    syncAuth();
    const interval = setInterval(syncAuth, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const savedTheme =
      typeof window !== "undefined"
        ? localStorage.getItem("sentinel-mesh-theme")
        : null;
    const initialTheme = savedTheme === "light" ? "light" : "dark";
    setTheme(initialTheme);
    document.documentElement.dataset.theme = initialTheme;
  }, []);

  function handleLogout() {
    clearTokens();
    setAuthed(false);
    setOpen(false);
    router.push("/login");
  }

  function toggleTheme() {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("sentinel-mesh-theme", next);
      return next;
    });
  }

  return (
    <div className="fixed top-2.5 right-4 z-[70] flex items-center gap-2">
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        type="button"
        onClick={toggleTheme}
        className="w-9 h-9 rounded-lg border border-border-1 glass-panel text-chrome-dim hover:border-holo hover:text-holo transition-colors flex items-center justify-center"
        aria-label="Toggle theme"
        title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={theme}
            initial={{ rotate: -90, opacity: 0, scale: 0.7 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 90, opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.2 }}
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </motion.span>
        </AnimatePresence>
      </motion.button>

      <div className="relative">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setOpen((value) => !value)}
          className="flex items-center gap-2 px-3 py-2 border border-border-1 rounded-lg glass-panel text-[13px] font-sans font-medium text-chrome-dim hover:border-holo hover:text-holo transition-colors"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              authed
                ? "bg-plasma shadow-[0_0_8px_var(--plasma)]"
                : "bg-chrome-dim/50"
            }`}
          />
          <User size={13} />
          <span>{authed ? "Operator" : "Guest"}</span>
          <ChevronDown
            size={13}
            className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </motion.button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="absolute right-0 mt-2 w-52 glass-panel border border-border-2 rounded-xl p-2 shadow-2xl"
            >
              {authed ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-sans text-chrome-dim hover:bg-surface-2 hover:text-holo transition-colors"
                  >
                    <User size={13} />
                    View profile
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-sans text-chrome-dim hover:bg-surface-2 hover:text-ember transition-colors"
                  >
                    <LogOut size={13} />
                    Logout
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-sans text-chrome-dim hover:bg-surface-2 hover:text-holo transition-colors"
                >
                  <LogIn size={13} />
                  Sign in / Register
                </Link>
              )}

              <div className="my-1 border-t border-border-1" />

              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-sans text-chrome-dim hover:bg-surface-2 hover:text-holo transition-colors"
              >
                <Settings size={13} />
                Runtime Settings
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
