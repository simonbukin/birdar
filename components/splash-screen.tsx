"use client";

import { motion } from "motion/react";
import { BirdIcon } from "./bird-icon";

export function SplashScreen() {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-surface"
    >
      <BirdIcon size={80} className="mb-6 text-on-surface" />
      <h1 className="font-display text-6xl font-bold tracking-tight text-on-surface">
        BIRDAR
      </h1>
      <p className="mt-3 font-display text-lg tracking-widest text-on-surface-muted">
        BIRDS ARE EVERYWHERE
      </p>
    </motion.div>
  );
}
