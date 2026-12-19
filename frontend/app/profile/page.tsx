"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Github,
  KeyRound,
  LogIn,
  LogOut,
  Settings,
  User,
} from "lucide-react";
import NavBar from "../components/NavBar";
import PageFooter from "../components/PageFooter";
import { clearTokens, getAccessToken, getMe, type UserPublic } from "../lib/apis";

function mask(value?: string) {
  if (!value) return "Not configured";
  if (value.length <= 8) return "Configured";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

export default function ProfilePage() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [llmSummary, setLlmSummary] = useState<{
    provider: string;
    model_name: string;
    api_key: string;
  }>({ provider: "openai", model_name: "gpt-4o", api_key: "" });
  const [ghSummary, setGhSummary] = useState<{
    github_token: string;
    github_repo: string;
  }>({ github_token: "", github_repo: "" });

  useEffect(() => {
    try {
      const rawLlm = localStorage.getItem("sentinel_mesh_llm_config");
      if (rawLlm) setLlmSummary((p) => ({ ...p, ...JSON.parse(rawLlm) }));
      const rawGh = localStorage.getItem("sentinel_mesh_github_config");
      if (rawGh) setGhSummary((p) => ({ ...p, ...JSON.parse(rawGh) }));
    } catch {
      // ignore
    }

    if (!getAccessToken()) {
      setLoading(false);
      return;
    }

    getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <NavBar variant="inner" />
      <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-12 pt-24 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3"
        >
          <div className="w-12 h-12 rounded-xl border border-holo/40 bg-holo/10 flex items-center justify-center">
            <User size={22} className="text-holo" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold">Operator Profile</h1>
            <p className="text-sm font-sans text-chrome-dim">
              Identity and SentinelMesh integration status
            </p>
          </div>
        </motion.div>

        {!loading && !user && (
          <section className="glass-panel rounded-2xl p-6 border border-border-1 space-y-4">
            <h2 className="font-display font-bold text-lg">Not signed in</h2>
            <p className="text-sm font-sans text-chrome-dim leading-relaxed">
              Sign in to sync incident history and encrypted integration keys
              with PostgreSQL.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-xs"
            >
              <LogIn size={14} />
              Sign In
            </Link>
          </section>
        )}

        {user && (
          <section className="border-beam glass-panel rounded-2xl p-6 flex items-center justify-between gap-4">
            <div className="space-y-1 text-sm font-sans">
              <div className="text-lg font-display font-bold text-chrome">
                {user.username}
              </div>
              <div className="text-chrome-dim">{user.email}</div>
              <span className="inline-block px-2 py-0.5 rounded-full bg-plasma/10 border border-plasma/30 font-mono text-plasma text-[10px]">
                {user.is_active ? "ACTIVE OPERATOR" : "INACTIVE"}
              </span>
            </div>
            <button
              onClick={() => {
                clearTokens();
                setUser(null);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-ember/40 text-xs font-sans font-medium text-ember hover:bg-ember/15"
            >
              <LogOut size={14} />
              Logout
            </button>
          </section>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.div
            whileHover={{ y: -3 }}
            className="futuristic-glow-hover glass-panel rounded-2xl p-5 border border-border-1 space-y-2 text-sm font-sans transition-all"
          >
            <div className="flex items-center gap-2 text-holo font-display font-semibold">
              <KeyRound size={15} />
              <span>LLM Runtime</span>
            </div>
            <p className="text-chrome-dim">Provider: <span className="font-mono text-chrome">{llmSummary.provider}</span></p>
            <p className="text-chrome-dim">Model: <span className="font-mono text-chrome">{llmSummary.model_name}</span></p>
            <p className="text-chrome-dim">
              Key: <span className="font-mono text-chrome">{mask(llmSummary.api_key)}</span>
            </p>
          </motion.div>

          <motion.div
            whileHover={{ y: -3 }}
            className="futuristic-glow-hover glass-panel rounded-2xl p-5 border border-border-1 space-y-2 text-sm font-sans transition-all"
          >
            <div className="flex items-center gap-2 text-plasma font-display font-semibold">
              <Github size={15} />
              <span>GitHub MCP</span>
            </div>
            <p className="text-chrome-dim">
              Repo: <span className="font-mono text-chrome">{ghSummary.github_repo || "Not set"}</span>
            </p>
            <p className="text-chrome-dim">
              Token: <span className="font-mono text-chrome">{mask(ghSummary.github_token)}</span>
            </p>
          </motion.div>
        </div>

        <Link
          href="/settings"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border-2 text-xs font-sans font-medium text-chrome hover:border-holo hover:text-holo"
        >
          <Settings size={14} />
          Configure Settings
        </Link>
      </main>
      <PageFooter />
    </div>
  );
}
