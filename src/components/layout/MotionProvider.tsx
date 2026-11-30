"use client";

import { MotionConfig } from "framer-motion";

// Con «Riduci movimento» attivo, framer-motion salta spostamenti e
// ingrandimenti e lascia solo le dissolvenze (audit A1).
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
