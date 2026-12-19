"use client";

import { motion } from "framer-motion";

const particles = [
  { x: "14%", y: "22%", delay: 0, dur: 9, color: "var(--holo)" },
  { x: "78%", y: "18%", delay: 1.5, dur: 11, color: "var(--plasma)" },
  { x: "64%", y: "72%", delay: 3, dur: 10, color: "var(--quantum)" },
  { x: "26%", y: "78%", delay: 2, dur: 12, color: "var(--holo)" },
  { x: "88%", y: "52%", delay: 0.8, dur: 8, color: "var(--plasma)" },
];

export default function AmbientBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Futuristic Cyber Mesh Grid */}
      <div className="absolute inset-0 cyber-grid opacity-85" />

      {/* Rotating Holographic Radar Ring */}
      <div
        className="hud-orbit-ring absolute -top-48 right-[-140px] h-[540px] w-[540px] rounded-full opacity-20"
        style={{
          border: "1px dashed color-mix(in srgb, var(--holo) 55%, transparent)",
          boxShadow: "inset 0 0 80px color-mix(in srgb, var(--holo) 16%, transparent)",
        }}
      />

      {/* Floating Aurora Orbs (High luminous presence in both Dark & Light mode) */}
      <div
        className="aurora-orb absolute -top-36 -left-32 h-[540px] w-[540px] rounded-full blur-[110px] opacity-30"
        style={{
          background:
            "radial-gradient(circle, var(--holo) 0%, transparent 68%)",
        }}
      />
      <div
        className="aurora-orb absolute top-1/3 -right-40 h-[580px] w-[580px] rounded-full blur-[120px] opacity-25"
        style={{
          background:
            "radial-gradient(circle, var(--quantum) 0%, transparent 68%)",
          animationDelay: "-5s",
        }}
      />
      <div
        className="aurora-orb absolute -bottom-44 left-1/3 h-[500px] w-[500px] rounded-full blur-[110px] opacity-25"
        style={{
          background:
            "radial-gradient(circle, var(--plasma) 0%, transparent 68%)",
          animationDelay: "-10s",
        }}
      />

      {/* Floating Neural Data Nodes */}
      {particles.map((p, idx) => (
        <motion.span
          key={idx}
          initial={{ y: 0, opacity: 0.25, scale: 0.8 }}
          animate={{
            y: [-16, 16, -16],
            opacity: [0.25, 0.75, 0.25],
            scale: [0.85, 1.3, 0.85],
          }}
          transition={{
            duration: p.dur,
            repeat: Infinity,
            delay: p.delay,
            ease: "easeInOut",
          }}
          className="absolute w-1.5 h-1.5 rounded-full"
          style={{
            left: p.x,
            top: p.y,
            backgroundColor: p.color,
            boxShadow: `0 0 14px ${p.color}`,
          }}
        />
      ))}

      {/* Subtle Animated HUD Scanlines */}
      <motion.div
        initial={{ y: "-10%" }}
        animate={{ y: "110vh" }}
        transition={{
          duration: 8.5,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-x-0 h-[2px] opacity-25"
        style={{
          background:
            "linear-gradient(90deg, transparent, var(--holo), var(--plasma), transparent)",
          boxShadow: "0 0 22px var(--holo)",
        }}
      />

      <motion.div
        initial={{ x: "-10%" }}
        animate={{ x: "110vw" }}
        transition={{
          duration: 14,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-y-0 w-[1.5px] opacity-15"
        style={{
          background:
            "linear-gradient(180deg, transparent, var(--quantum), var(--holo), transparent)",
        }}
      />

      {/* Soft Edge Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at center, transparent 48%, var(--void) 100%)",
          opacity: 0.55,
        }}
      />
    </div>
  );
}
