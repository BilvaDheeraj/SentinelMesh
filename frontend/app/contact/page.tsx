"use client";

import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Mail, Send } from "lucide-react";
import NavBar from "../components/NavBar";
import PageFooter from "../components/PageFooter";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSent(true);
    setName("");
    setEmail("");
    setMessage("");
  }

  return (
    <div className="min-h-screen flex flex-col">
      <NavBar variant="inner" />
      <main className="flex-1 max-w-2xl mx-auto w-full px-6 py-12 pt-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-beam glass-panel rounded-2xl p-8 space-y-6"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-holo/15 border border-holo/40 flex items-center justify-center">
              <Mail size={18} className="text-holo" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold">
                Mission Support
              </h1>
              <p className="text-sm font-sans text-chrome-dim">
                Contact the SentinelMesh engineering team
              </p>
            </div>
          </div>

          {sent ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-5 rounded-xl bg-plasma/10 border border-plasma/40 text-sm font-sans text-plasma flex items-center gap-3"
            >
              <CheckCircle2 size={18} />
              <span>
                Transmission received. An SRE platform engineer will respond
                shortly.
              </span>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                  Operator Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-sm font-sans text-chrome focus:outline-none focus:border-holo"
                />
              </div>
              <div>
                <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.io"
                  className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-sm font-sans text-chrome focus:outline-none focus:border-holo"
                />
              </div>
              <div>
                <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your cluster topology, MCP setup question, or feedback..."
                  className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-sm font-chat text-chrome focus:outline-none focus:border-holo"
                />
              </div>
              <button
                type="submit"
                className="holo-shimmer futuristic-glow-hover inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-xs hover:scale-[1.02] transition-transform"
              >
                <Send size={14} />
                Send Transmission
              </button>
            </form>
          )}
        </motion.div>
      </main>
      <PageFooter />
    </div>
  );
}
