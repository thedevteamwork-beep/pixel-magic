"use client";

import { createContext, useContext } from "react";

export const OutOfCreditsContext = createContext<((error: unknown) => void) | null>(null);

/**
 * Reports a generate failure; opens the "add credits" dialog if (and only if) it was refused for lack of credits.
 * Call this from every studio's generate-failure handler, alongside whatever it already shows for other errors.
 */
export function useOutOfCreditsAlert(): (error: unknown) => void {
  const alert = useContext(OutOfCreditsContext);
  if (!alert) throw new Error("useOutOfCreditsAlert needs an OutOfCreditsProvider above it");
  return alert;
}
