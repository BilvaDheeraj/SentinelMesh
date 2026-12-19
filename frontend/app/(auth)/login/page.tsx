"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertCircle, Github, LogIn, ShieldCheck } from "lucide-react";
import NavBar from "../../components/NavBar";
import { login, startOAuth } from "../../lib/apis";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      router.push("/chat");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "github") {
    try {
      const redirectUri = `${window.location.origin}/auth/callback?provider=${provider}`;
      const url = await startOAuth(provider, redirectUri);
      if (url) window.location.href = url;
      else setError(`${provider} OAuth is not configured on the backend.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth start failed");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <NavBar variant="auth" />
      <main className="flex-1 flex items-center justify-center px-6 pt-20 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="w-full max-w-md border-beam glass-panel rounded-2xl p-8 shadow-2xl space-y-6"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-holo/15 border border-holo/40 flex items-center justify-center">
              <ShieldCheck size={20} className="text-holo" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold">Operator Sign In</h1>
              <p className="text-sm font-sans text-chrome-dim">
                Sync incidents & encrypted MCP secrets
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-ember/15 border border-ember/40 text-xs font-sans text-ember flex items-center gap-2">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sre@company.io"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-sm font-sans text-chrome focus:outline-none focus:border-holo"
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-sm font-sans text-chrome focus:outline-none focus:border-holo"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="holo-shimmer futuristic-glow-hover w-full py-3 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-sm flex items-center justify-center gap-2 hover:scale-[1.01] transition-transform disabled:opacity-50"
            >
              <LogIn size={15} />
              {loading ? "Authenticating..." : "Sign In"}
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleOAuth("github")}
              className="py-2.5 rounded-xl border border-border-1 bg-surface-2 text-xs font-sans font-medium text-chrome hover:border-holo flex items-center justify-center gap-2"
            >
              <Github size={14} /> GitHub
            </button>
            <button
              type="button"
              onClick={() => handleOAuth("google")}
              className="py-2.5 rounded-xl border border-border-1 bg-surface-2 text-xs font-sans font-medium text-chrome hover:border-holo"
            >
              Google SSO
            </button>
          </div>

          <p className="text-center text-xs font-sans text-chrome-dim">
            No operator account?{" "}
            <Link href="/register" className="text-holo hover:underline">
              Create one
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
}
