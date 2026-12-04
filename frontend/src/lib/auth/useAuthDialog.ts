"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AuthDialogMode } from "./paths";

export type AuthRequest = {
  /** The form shown first. Defaults to sign-up: most people asked here don't have an account yet. */
  mode?: AuthDialogMode;
  /** Why an account is needed right now, shown under the title. */
  reason?: string;
  /** Where Google or a confirmation email brings them back to. Defaults to this page. */
  next?: string;
  /** Runs once they are signed in. */
  onSignedIn?: () => void;
  /** Runs before Google or "Forgot password" leave the page, so a draft can be kept. */
  onLeave?: () => void;
};

export const AuthDialogContext = createContext<((request: AuthRequest) => void) | null>(null);

/** Opens the sign-in dialog over the current page. */
export function useAuthDialog(): (request: AuthRequest) => void {
  const open = useContext(AuthDialogContext);
  if (!open) throw new Error("useAuthDialog needs an AuthDialogProvider above it");
  return open;
}

/**
 * Opens the sign-in dialog. Once the page knows they are signed in, `resume` carries on with what they started.
 * It runs a while after it was made, so it should start the action afresh (submit the form, click the button) and
 * let the current handler run, not call one from the render that asked.
 */
export function useSignInToContinue(
  signedIn: boolean | null,
): (request: AuthRequest & { resume?: () => void }) => void {
  const openAuth = useAuthDialog();
  const pending = useRef<(() => void) | null>(null);
  const [finished, setFinished] = useState(0);

  // Waits for `signedIn` too: it can update a moment after the dialog reports success.
  useEffect(() => {
    const resume = pending.current;
    if (!finished || !signedIn || !resume) return;
    pending.current = null;
    // After the dialog has closed and given focus back.
    requestAnimationFrame(resume);
  }, [finished, signedIn]);

  return useCallback(
    ({ resume, ...request }) =>
      openAuth({
        ...request,
        onSignedIn: () => {
          request.onSignedIn?.();
          if (!resume) return;
          pending.current = resume;
          setFinished((count) => count + 1);
        },
      }),
    [openAuth],
  );
}
