"use client";

import { motion } from "framer-motion";

export default function AmbientBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Cyber Mesh Grid */}
      <div className="absolute inset-0 cyber-grid opacity-75" />

      {/* Floating Aurora Orbs */}
      <div
        className="aurora-orb absolute -top-36 -left-32 h-[520px] w-[520px] rounded-full blur-[120px] opacity-25"
        style={{
          background:
            "radial-gradient(circle, var(--holo) 0%, transparent 70%)",
        }}
      />
      <div
        className="aurora-orb absolute top-1/3 -right-40 h-[560px] w-[560px] rounded-full blur-[130px] opacity-20"
        style={{
          background:
            "radial-gradient(circle, var(--quantum) 0%, transparent 70%)",
          animationDelay: "-5s",
        }}
      />
      <div
        className="aurora-orb absolute -bottom-44 left-1/3 h-[480px] w-[480px] rounded-full blur-[120px] opacity-20"
        style={{
          background:
            "radial-gradient(circle, var(--plasma) 0%, transparent 70%)",
          animationDelay: "-10s",
        }}
      />

      {/* Subtle Animated HUD Scanline */}
      <motion.div
        initial={{ y: "-10%" }}
        animate={{ y: "110vh" }}
        transition={{
          duration: 9,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-x-0 h-[2px] opacity-20"
        style={{
          background:
            "linear-gradient(90deg, transparent, var(--holo), var(--plasma), transparent)",
          boxShadow: "0 0 18px var(--holo)",
        }}
      />

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at center, transparent 45%, var(--void) 100%)",
          opacity: 0.7,
        }}
      />
    </div>
  );
}
