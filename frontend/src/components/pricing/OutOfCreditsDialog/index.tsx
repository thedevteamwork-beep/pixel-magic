"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api/client";
import type { Addon } from "@/lib/api/billingTypes";
import { fetchModels } from "@/lib/api/models";
import type { PublicModel } from "@/lib/api/types";
import { useSignedIn } from "@/lib/auth/useSignedIn";
import { OutOfCreditsContext } from "@/lib/billing/useOutOfCreditsAlert";
import { isOutOfCredits } from "@/lib/generate/messages";
import { ButtonWithLink } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { OneTimePanel } from "../OneTimePanel";
import styles from "./main.module.css";

/**
 * Lets any studio report a failed generate attempt; opens this dialog if (and only if) it was for lack of credits,
 * with a quick top-up right there so Generate isn't a dead end.
 */
export function OutOfCreditsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const alert = useCallback((error: unknown) => {
    if (isOutOfCredits(error)) setOpen(true);
  }, []);
  return (
    <OutOfCreditsContext.Provider value={alert}>
      {children}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add credits to keep going"
        className="w-[min(600px,calc(100%-32px))]"
      >
        {open && <OutOfCreditsBody />}
      </Modal>
    </OutOfCreditsContext.Provider>
  );
}

function OutOfCreditsBody() {
  const signedIn = useSignedIn();
  const [addons, setAddons] = useState<Addon[] | null>(null);
  const [models, setModels] = useState<PublicModel[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    api.get<Addon[]>("/v1/addons").then(
      (list) => current && setAddons(list),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    let current = true;
    // Model prices are extra detail here: the pack list stays usable without them.
    fetchModels().then((list) => current && setModels(list));
    return () => {
      current = false;
    };
  }, []);

  return (
    <div className={styles.body}>
      <p className={styles.intro}>That needs more credits than you have left. Top up below, or see every plan.</p>
      {failed && (
        <p role="alert" className={styles.error}>
          Couldn’t load prices. Check your connection and try again.
        </p>
      )}
      {!failed &&
        (addons === null ? (
          <p className={styles.loading}>
            <LoaderCircle size={16} className={styles.spinner} aria-hidden="true" />
            Loading prices…
          </p>
        ) : (
          addons.length > 0 && <OneTimePanel addons={addons} models={models} signedIn={Boolean(signedIn)} />
        ))}
      <ButtonWithLink href="/pricing" variant="outline" fullWidth>
        See all plans
      </ButtonWithLink>
    </div>
  );
}
