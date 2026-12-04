"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { isSupabaseEnabled } from "@/lib/env";
import type { AuthDialogMode } from "@/lib/auth/paths";
import { AuthDialogContext, type AuthRequest } from "@/lib/auth/useAuthDialog";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Modal } from "@/ui/Modal";
import { AuthForm } from "../AuthForm";
import styles from "./main.module.css";

/** Lets any page ask for sign-in in a dialog, so the user keeps their prompt, uploads and settings. */
export function AuthDialogProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<AuthRequest | null>(null);
  const [mode, setMode] = useState<AuthDialogMode>("sign-up");
  const [next, setNext] = useState("/");
  const active = useRef<AuthRequest | null>(null);
  const open = request !== null;

  const show = useCallback((incoming: AuthRequest) => {
    active.current = incoming;
    setRequest(incoming);
    setMode(incoming.mode ?? "sign-up");
    setNext(incoming.next ?? window.location.pathname + window.location.search);
  }, []);

  const close = useCallback(() => {
    active.current = null;
    setRequest(null);
  }, []);

  const finish = useCallback(() => {
    const done = active.current;
    if (!done) return;
    close();
    done.onSignedIn?.();
  }, [close]);

  // Signed in some other way while it is open (the confirmation link, then back to this tab): it has done its job.
  useEffect(() => {
    if (!open || !isSupabaseEnabled()) return;
    let userBefore: string | null | undefined;
    const { data } = createSupabaseBrowserClient().auth.onAuthStateChange((event, session) => {
      const user = session?.user.id ?? null;
      if (event === "INITIAL_SESSION") userBefore = user;
      // Supabase also says SIGNED_IN when a tab regains focus, so only a different user counts.
      else if (event === "SIGNED_IN" && user && user !== userBefore) finish();
    });
    return () => data.subscription.unsubscribe();
  }, [open, finish]);

  return (
    <AuthDialogContext.Provider value={show}>
      {children}
      <Modal
        open={open}
        onClose={close}
        title={mode === "sign-in" ? "Log in to continue" : "Create your account"}
        closeLabel="Close"
        className="w-[min(460px,calc(100%-32px))]"
      >
        {request && (
          <div className={styles.body}>
            <AuthForm
              key={mode}
              mode={mode}
              next={next}
              failed={false}
              enabled={isSupabaseEnabled()}
              reason={request.reason}
              onSignedIn={finish}
              onModeChange={setMode}
              onLeave={request.onLeave}
            />
          </div>
        )}
      </Modal>
    </AuthDialogContext.Provider>
  );
}
