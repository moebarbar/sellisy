import { useEffect, useState } from "react";

// Tracks the user's prefers-reduced-motion setting. Needed for SVG SMIL
// <animate> loops, which CSS's prefers-reduced-motion media query cannot
// disable — components must conditionally render them instead.
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}
