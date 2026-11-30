"use client";

import { Loader2, WandSparkles } from "lucide-react";
import { useRef } from "react";
import { insertToken } from "@/lib/marketing/tokens";
import type { TokenAssignment } from "@/types/marketing";
import { NOTES_COUNTER_FROM, NOTES_LIMIT } from "../constants";
import styles from "./main.module.css";

type PromptBoxProps = {
  value: string;
  /** The attached photos' tokens; a chip for each puts its token at the caret. */
  tokens: readonly TokenAssignment[];
  adapting: boolean;
  /** A template is applied and a product is set, so "Adapt to my product" can run. */
  canAdapt: boolean;
  onChange: (value: string) => void;
  onAdapt: () => void;
};

type Selection = { start: number; end: number };

/** The notes box's id, so "Change" in the Recreate modal and the phone sheet can put the caret in it. */
export const NOTES_ID = "marketing-ad-notes";

/** The user's own notes for the ad, with chips that insert the photos' `@ImageN` tokens. */
export function PromptBox({ value, tokens, adapting, canAdapt, onChange, onAdapt }: PromptBoxProps) {
  const input = useRef<HTMLTextAreaElement>(null);
  // Where the caret was last; before the box is used a token goes at the end.
  const selection = useRef<Selection | null>(null);
  const showCount = value.length >= NOTES_LIMIT - NOTES_COUNTER_FROM;

  function insert(token: string) {
    const at = selection.current ?? { start: value.length, end: value.length };
    const { text, caret } = insertToken(value, token, Math.min(at.start, value.length), Math.min(at.end, value.length));
    if (text.length > NOTES_LIMIT) return;
    onChange(text);
    selection.current = { start: caret, end: caret };
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className={styles.prompt} data-busy={adapting}>
      <textarea
        ref={input}
        id={NOTES_ID}
        className={styles.promptInput}
        value={value}
        rows={2}
        maxLength={NOTES_LIMIT}
        placeholder="Describe your ad (optional)…"
        aria-label="Describe your ad"
        aria-busy={adapting}
        onChange={(event) => onChange(event.target.value)}
        onSelect={(event) => {
          const { selectionStart, selectionEnd } = event.currentTarget;
          selection.current = { start: selectionStart, end: selectionEnd };
        }}
      />
      {(tokens.length > 0 || canAdapt || adapting || showCount) && (
        <div className={styles.promptTools}>
          {tokens.map((item) => (
            <button
              key={item.token}
              type="button"
              className={styles.tokenChip}
              title={`Insert ${item.token} (${item.name})`}
              aria-label={`Insert ${item.token}, ${item.name}`}
              onClick={() => insert(item.token)}
            >
              {item.token}
            </button>
          ))}
          {adapting ? (
            <span className={styles.adapting} role="status">
              <Loader2 size={13} className={styles.spin} aria-hidden="true" />
              Adapting to your product…
            </span>
          ) : (
            canAdapt && (
              <button type="button" className={styles.adaptButton} onClick={onAdapt}>
                <WandSparkles size={13} aria-hidden="true" />
                Adapt to my product
              </button>
            )
          )}
          {showCount && (
            <span className={styles.promptCount} data-over={value.length >= NOTES_LIMIT}>
              {value.length}/{NOTES_LIMIT}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
