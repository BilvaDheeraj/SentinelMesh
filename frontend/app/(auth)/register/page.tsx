"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AlertCircle, UserPlus } from "lucide-react";
import NavBar from "../../components/NavBar";
import { login, register } from "../../lib/apis";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register(email, username, password);
      await login(email, password);
      router.push("/chat");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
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
            <div className="w-10 h-10 rounded-xl bg-plasma/15 border border-plasma/40 flex items-center justify-center">
              <UserPlus size={20} className="text-plasma" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold">
                Create Operator
              </h1>
              <p className="text-sm font-sans text-chrome-dim">
                Enroll in SentinelMesh Command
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
                Username
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="oncall_lead"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-sm font-sans text-chrome focus:outline-none focus:border-holo"
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-sm font-sans text-chrome focus:outline-none focus:border-holo"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="holo-shimmer futuristic-glow-hover w-full py-3 rounded-xl bg-gradient-to-r from-plasma to-holo text-void font-display font-bold text-sm flex items-center justify-center gap-2 hover:scale-[1.01] transition-transform disabled:opacity-50"
            >
              <UserPlus size={15} />
              {loading ? "Provisioning..." : "Register & Launch"}
            </button>
          </form>

          <p className="text-center text-xs font-sans text-chrome-dim">
            Already registered?{" "}
            <Link href="/login" className="text-holo hover:underline">
              Sign in
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
}
