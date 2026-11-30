"use client";

import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { filterPresets } from "@/lib/marketing/presets";
import type { AdFormat, PromptPreset } from "@/types/marketing";
import { Modal } from "@/ui/Modal";
import { CATEGORY_ICONS } from "../constants";
import { useMarketing } from "../MarketingContext";
import type { PresetKind } from "../MarketingContext/usePresetActions";
import { FORMAT_TABS, HOOK_TABS, SETTING_TABS, adFormats, adHooks, adSettings } from "../templates";
import { PresetEditor } from "./PresetEditor";
import { StyleCard, type StyleItem } from "./StyleCard";
import styles from "./main.module.css";

/** Style is the ad's format; hooks and settings can also be the user's own. */
export type StyleKind = "format" | PresetKind;

type StyleModalProps = { kind: StyleKind; open: boolean; onClose: () => void };

const TITLES: Record<StyleKind, string> = {
  format: "Choose style",
  hook: "Choose a hook",
  setting: "Choose a setting",
};
const NOUNS: Record<StyleKind, string> = { format: "style", hook: "hook", setting: "setting" };

/** A style's own id: two styles can share a title ("Tutorial"), so it is the template type, else category and title. */
function formatId(format: AdFormat): string {
  return format.type ?? `${format.category}:${format.title}`;
}

function formatItems(list: readonly AdFormat[]): StyleItem[] {
  return list.map((f) => ({ ...f, key: formatId(f), mine: false, value: f }));
}

function presetItems(list: readonly PromptPreset[]): StyleItem[] {
  return list.map((p) => ({ ...p, key: p.slug, mine: Boolean(p.mineId), value: p }));
}

/**
 * Choose a style, hook or setting: categories on the left, a search box and a grid of previews. A hook or setting can
 * be copied and changed ("Customize"), or written from scratch, and saved as the user's own.
 */
export function StyleModal({ kind, open, onClose }: StyleModalProps) {
  const [editor, setEditor] = useState<{ preset?: PromptPreset } | null>(null);
  const preset = kind === "format" ? undefined : kind;

  return (
    <>
      <Modal open={open} onClose={onClose} title={TITLES[kind]} className={styles.modal}>
        <Body
          kind={kind}
          onClose={onClose}
          onEdit={(target) => {
            onClose();
            setEditor({ preset: target });
          }}
        />
      </Modal>
      {preset && (
        <PresetEditor
          open={editor !== null}
          onClose={() => setEditor(null)}
          kind={preset}
          preset={editor?.preset}
          onSaved={onClose}
        />
      )}
    </>
  );
}

type BodyProps = { kind: StyleKind; onClose: () => void; onEdit: (preset?: PromptPreset) => void };

function Body({ kind, onClose, onEdit }: BodyProps) {
  const { state, myHooks, mySettings, ensurePresets, selectFormat, selectHook, selectSetting } = useMarketing();
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const noun = NOUNS[kind];
  const preset = kind === "format" ? undefined : kind;
  const chosen =
    kind === "format" ? state.composer.format : kind === "hook" ? state.composer.hook : state.composer.setting;
  const saved = kind === "hook" ? myHooks : kind === "setting" ? mySettings : [];

  // My hooks and My settings load once, the first time the modal opens for them. A failure is shown in the grid.
  useEffect(() => {
    if (preset) void ensurePresets().catch(() => undefined);
  }, [preset, ensurePresets]);

  const builtIns = kind === "format" ? formatItems(adFormats) : presetItems(kind === "hook" ? adHooks : adSettings);
  const tabs: readonly string[] = [
    ...(saved.length > 0 ? ["Mine"] : []),
    ...(kind === "format" ? FORMAT_TABS : kind === "hook" ? HOOK_TABS : SETTING_TABS),
  ];
  const activeTab = tabs.includes(tab) ? tab : "All";
  const items = filterPresets([...presetItems(saved), ...builtIns], activeTab, query);
  const chosenKey = !chosen
    ? undefined
    : kind === "format"
      ? formatId(chosen as AdFormat)
      : (chosen as PromptPreset).slug;
  const isChosen = (item: StyleItem) => item.key === chosenKey;

  // Choosing closes the modal; choosing the chosen one again clears it.
  function choose(item: StyleItem) {
    const next = isChosen(item) ? undefined : item.value;
    if (kind === "format") selectFormat(next as AdFormat | undefined);
    else if (kind === "hook") selectHook(next as PromptPreset | undefined);
    else selectSetting(next as PromptPreset | undefined);
    if (next) onClose();
  }

  return (
    <div className={styles.body}>
      <div className={styles.categories} role="group" aria-label={`${noun} categories`}>
        {tabs.map((name) => {
          const Icon = CATEGORY_ICONS[name] ?? CATEGORY_ICONS.All;
          return (
            <button
              key={name}
              type="button"
              className={styles.category}
              aria-pressed={name === activeTab}
              onClick={() => setTab(name)}
            >
              <Icon size={15} aria-hidden="true" />
              {name}
            </button>
          );
        })}
      </div>

      <div className={styles.content}>
        <div className={styles.contentHead}>
          <h3>{activeTab === "All" ? `All ${noun}s` : activeTab}</h3>
          <label className={styles.search}>
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder="Search"
              aria-label={`Search ${noun}s`}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>

        {preset && state.presetsStatus === "error" && (
          <p className={styles.note} role="alert">
            Couldn&apos;t load your {noun}s.{" "}
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => void ensurePresets().catch(() => undefined)}
            >
              Retry
            </button>
          </p>
        )}

        <ul className={styles.grid}>
          {preset && (
            <li>
              <button type="button" className={styles.newCard} onClick={() => onEdit()}>
                <span className={styles.newIcon} aria-hidden="true">
                  <Plus size={18} />
                </span>
                New {noun}
              </button>
            </li>
          )}
          {items.map((item) => (
            <li key={item.key}>
              <StyleCard
                item={item}
                chosen={isChosen(item)}
                editable={Boolean(preset)}
                onChoose={() => choose(item)}
                onEdit={() => onEdit(item.value as PromptPreset)}
              />
            </li>
          ))}
        </ul>
        {items.length === 0 && (
          <p className={styles.note}>{query ? `No ${noun}s match “${query.trim()}”.` : `No ${noun}s here yet.`}</p>
        )}
      </div>
    </div>
  );
}
