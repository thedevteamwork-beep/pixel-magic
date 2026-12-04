"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { PROMPT_FAILED } from "@/lib/marketing/generate";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import styles from "./main.module.css";

type ReviewDialogProps = {
  /** The prompt being written; a new one after Retry. */
  result: Promise<string>;
  /** The longest prompt the model takes. */
  limit: number;
  credits: number | null;
  onRetry: () => void;
  onCancel: () => void;
  onGenerate: (prompt: string) => void;
};

type Outcome = { result: Promise<string>; error?: string };

/** "Review prompt": the written prompt, editable, with a length counter; Generate uses the edited text. */
export function ReviewDialog({ result, limit, credits, onRetry, onCancel, onGenerate }: ReviewDialogProps) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [text, setText] = useState("");
  const counterId = useId();

  useEffect(() => {
    let live = true;
    result.then(
      (prompt) => {
        if (!live) return;
        setText(prompt);
        setOutcome({ result });
      },
      (failure: unknown) => {
        if (live) setOutcome({ result, error: failure instanceof Error ? failure.message : PROMPT_FAILED });
      },
    );
    return () => {
      live = false;
    };
  }, [result]);

  // Until this prompt settles (also right after Retry), it is still being written.
  const settled = outcome?.result === result ? outcome : null;
  const over = text.length > limit;
  const price = credits === null ? "" : ` · ${credits} ${credits === 1 ? "credit" : "credits"}`;

  return (
    <Modal open title="Review your ad prompt" onClose={onCancel} className={styles.review}>
      <div className={styles.reviewBody}>
        {!settled && (
          <div className={styles.reviewWaiting} role="status">
            <Loader2 size={22} className={styles.spin} aria-hidden="true" />
            <p>Writing your ad prompt…</p>
            <small>This usually takes a few seconds.</small>
          </div>
        )}

        {settled?.error && (
          <p className={styles.error} role="alert">
            {settled.error}
          </p>
        )}

        {settled && !settled.error && (
          <>
            <textarea
              className={styles.reviewInput}
              value={text}
              aria-label="Ad prompt"
              aria-describedby={counterId}
              aria-invalid={over}
              onChange={(event) => setText(event.target.value)}
            />
            <p id={counterId} className={styles.reviewCount} data-over={over}>
              {over ? `Shorten it to ${limit} characters to generate. ` : ""}
              {text.length}/{limit}
            </p>
          </>
        )}

        <div className={styles.actions}>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          {settled?.error ? (
            <Button onClick={onRetry}>Retry</Button>
          ) : (
            <Button disabled={!settled || over || !text.trim()} onClick={() => onGenerate(text)}>
              <Sparkles size={15} aria-hidden="true" />
              {`Generate${price}`}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
