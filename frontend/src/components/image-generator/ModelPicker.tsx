"use client";

import { Check, ChevronDown, Search, Sparkles } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { StudioModel } from "@/types/image-generator";
import { Media } from "@/ui/Media";
import styles from "./main.module.css";

type ModelPickerProps = {
  models: readonly StudioModel[];
  value: string;
  onChange: (model: string) => void;
  disabled?: boolean;
  compact?: boolean;
};

/** The maker's logo on a light tile, or the model's glyph when it has no logo. */
function ModelMark({ model, glyphClass, logoClass }: { model: StudioModel; glyphClass: string; logoClass: string }) {
  if (!model.logo) {
    return (
      <span className={glyphClass} aria-hidden="true">
        {model.symbol}
      </span>
    );
  }
  return (
    <Media
      plain
      className={logoClass}
      media={{ kind: "image", src: model.logo, alt: "" }}
      sizes="40px"
      imageProps={{ unoptimized: true, className: "object-contain" }}
    />
  );
}

const GAP = 8;
const EDGE = 12;

/** A chip showing the current model that opens a searchable list of every model above it. */
export function ModelPicker({ models, value, onChange, disabled = false, compact = false }: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [left, setLeft] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuId = useId();
  const selected = models.find((model) => model.key === value) ?? models[0];
  const query = search.trim().toLowerCase();
  const filtered = models.filter((model) =>
    `${model.name} ${model.maker} ${model.description}`.toLowerCase().includes(query),
  );

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setSearch("");
    if (restoreFocus) buttonRef.current?.focus();
  }, []);

  function toggle() {
    if (open) return close(false);
    setAnchor(buttonRef.current?.getBoundingClientRect() ?? null);
    setOpen(true);
  }

  // Keep the menu on screen, then let them type straight away.
  useLayoutEffect(() => {
    if (!open || !anchor || !menuRef.current) return;
    const width = menuRef.current.offsetWidth;
    setLeft(Math.max(EDGE, Math.min(anchor.left, window.innerWidth - width - EDGE)));
    searchRef.current?.focus({ preventScroll: true });
    menuRef.current.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, anchor]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close(false);
    };
    const away = () => close(false);
    // Only close when the button the menu is anchored to actually moved under it: scrolling the
    // menu's own list doesn't move it, and neither does a trackpad's trailing momentum scroll
    // still firing after the gesture that opened this menu already ended.
    const scrolled = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (rect && anchor && Math.abs(rect.top - anchor.top) < 1 && Math.abs(rect.left - anchor.left) < 1) return;
      close(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", scrolled, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", away);
      window.removeEventListener("scroll", scrolled, true);
    };
  }, [open, close, anchor]);

  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowUp" && current <= 0) return searchRef.current?.focus();
    items[Math.min(items.length - 1, current + (event.key === "ArrowDown" ? 1 : -1))]?.focus();
  }

  function choose(key: string) {
    onChange(key);
    close(true);
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.modelTrigger} ${compact ? styles.compactModel : ""}`}
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Change image model, ${selected.name}`}
      >
        <ModelMark model={selected} glyphClass={styles.modelSymbol} logoClass={styles.modelLogo} />
        <span className={styles.modelIdentity}>
          <strong>{selected.name}</strong>
          <small>{selected.maker}</small>
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && anchor && (
        <div
          ref={menuRef}
          id={menuId}
          role="dialog"
          aria-label="Choose your image model"
          className={styles.modelMenu}
          style={{ left, bottom: window.innerHeight - anchor.top + GAP }}
          onKeyDown={onMenuKey}
        >
          <label className={styles.modelSearch}>
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search..."
              aria-label="Search image models"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (filtered[0]) choose(filtered[0].key);
                }
              }}
            />
          </label>
          <div className={styles.modelList} role="listbox" aria-label="Image models">
            {filtered.length > 0 && (
              <p className={styles.modelHeading}>
                <Sparkles size={12} aria-hidden="true" />
                {query ? "Results" : "Featured models"}
              </p>
            )}
            {filtered.map((model) => (
              <button
                type="button"
                role="option"
                key={model.key}
                className={styles.modelRow}
                aria-selected={value === model.key}
                onClick={() => choose(model.key)}
              >
                <ModelMark model={model} glyphClass={styles.modelTile} logoClass={styles.modelTileLogo} />
                <span className={styles.modelRowText}>
                  <span className={styles.modelRowName}>
                    {model.name}
                    {model.tag && <span className={styles.modelTag}>{model.tag}</span>}
                  </span>
                  <span className={styles.modelRowDescription}>{model.description}</span>
                </span>
                {value === model.key && <Check className={styles.selectedCheck} size={15} aria-hidden="true" />}
              </button>
            ))}
            {filtered.length === 0 && (
              <p className={styles.empty} role="status">
                No models match that search. Try a different name.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
