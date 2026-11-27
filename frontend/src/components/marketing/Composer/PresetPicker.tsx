"use client";

import { Pencil, Plus, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { filterPresets } from "@/lib/marketing/presets";
import type { AdFormat, PromptPreset } from "@/types/marketing";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useMarketing } from "../MarketingContext";
import type { PresetKind } from "../MarketingContext/usePresetActions";
import { FORMAT_TABS, HOOK_TABS, SETTING_TABS, adFormats, adHooks, adSettings } from "../templates";
import { PresetEditor } from "./PresetEditor";
import styles from "./main.module.css";

type Kind = "format" | PresetKind;

type Item = {
  key: string;
  title: string;
  description: string;
  prompt: string;
  category: string;
  imageUrl?: string;
  mine: boolean;
  value: AdFormat | PromptPreset;
};

const LABELS: Record<Kind, string> = { format: "Format", hook: "Hook", setting: "Setting" };

function formatItems(list: readonly AdFormat[]): Item[] {
  return list.map((f) => ({ ...f, key: f.title, mine: false, value: f }));
}

function presetItems(list: readonly PromptPreset[]): Item[] {
  return list.map((p) => ({ ...p, key: p.slug, mine: Boolean(p.mineId), value: p }));
}

/** A chip in the composer bar for one choice, and the picker it opens. */
export function PresetPicker({ kind }: { kind: Kind }) {
  const { state, myHooks, mySettings, ensurePresets, selectFormat, selectHook, selectSetting } = useMarketing();
  const [open, setOpen] = useState(false);
  const [editor, setEditor] = useState<{ preset?: PromptPreset } | null>(null);
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const label = LABELS[kind];
  const preset = kind === "format" ? undefined : kind;
  const chosen =
    kind === "format" ? state.composer.format : kind === "hook" ? state.composer.hook : state.composer.setting;
  const saved = kind === "hook" ? myHooks : kind === "setting" ? mySettings : [];

  // My hooks and My settings load once, the first time a picker opens. A failure is shown in the list.
  useEffect(() => {
    if (open && preset) void ensurePresets().catch(() => undefined);
  }, [open, preset, ensurePresets]);

  const builtIns = kind === "format" ? formatItems(adFormats) : presetItems(kind === "hook" ? adHooks : adSettings);
  const tabs: readonly string[] = [
    ...(saved.length > 0 ? ["Mine"] : []),
    ...(kind === "format" ? FORMAT_TABS : kind === "hook" ? HOOK_TABS : SETTING_TABS),
  ];
  const activeTab = tabs.includes(tab) ? tab : "All";
  const items = filterPresets([...presetItems(saved), ...builtIns], activeTab, query);
  const isChosen = (item: Item) =>
    kind === "format" ? chosen?.title === item.title : (chosen as PromptPreset | undefined)?.slug === item.key;

  function choose(item: Item) {
    const next = isChosen(item) ? undefined : item.value;
    if (kind === "format") selectFormat(next as AdFormat | undefined);
    else if (kind === "hook") selectHook(next as PromptPreset | undefined);
    else selectSetting(next as PromptPreset | undefined);
    if (next) setOpen(false);
  }

  function clear() {
    if (kind === "format") selectFormat();
    else if (kind === "hook") selectHook();
    else selectSetting();
  }

  return (
    <>
      <div className={styles.chip} data-active={Boolean(chosen)}>
        <button
          type="button"
          className={styles.chipMain}
          aria-haspopup="dialog"
          aria-label={chosen ? `Change ${label.toLowerCase()}: ${chosen.title}` : `Choose a ${label.toLowerCase()}`}
          onClick={() => setOpen(true)}
        >
          <span className={styles.chipText}>{chosen?.title ?? label}</span>
        </button>
        {chosen && (
          <button
            type="button"
            className={styles.chipClear}
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={clear}
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Choose a ${label.toLowerCase()}`}
        className={styles.picker}
      >
        <div className={styles.pickerBody}>
          <div className={styles.tabs} role="tablist" aria-label={label}>
            {tabs.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={name === activeTab}
                className={styles.tab}
                onClick={() => setTab(name)}
              >
                {name}
              </button>
            ))}
          </div>
          {preset && (
            <div className={styles.search}>
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                placeholder={`Search ${label.toLowerCase()}s`}
                aria-label={`Search ${label.toLowerCase()}s`}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          )}
          {preset && state.presetsStatus === "error" && (
            <p className={styles.note} role="alert">
              Couldn&apos;t load your {label.toLowerCase()}s.{" "}
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => void ensurePresets().catch(() => undefined)}
              >
                Retry
              </button>
            </p>
          )}
          {items.length === 0 ? (
            <p className={styles.note}>
              {preset && query
                ? `No ${label.toLowerCase()}s match “${query.trim()}”.`
                : `No ${label.toLowerCase()}s here yet.`}
            </p>
          ) : (
            <ul className={styles.presets}>
              {items.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    className={styles.presetPick}
                    aria-pressed={isChosen(item)}
                    onClick={() => choose(item)}
                  >
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt="" loading="lazy" />
                    ) : (
                      <span className={styles.presetThumb} aria-hidden="true" />
                    )}
                    <span className={styles.presetText}>
                      <strong>{item.title}</strong>
                      {item.description && <small>{item.description}</small>}
                    </span>
                  </button>
                  {preset && (
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`${item.mine ? "Edit" : "Customize"} ${item.title}`}
                      onClick={() => {
                        setOpen(false);
                        setEditor({ preset: item.value as PromptPreset });
                      }}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {preset && (
            <Button
              variant="outline"
              onClick={() => {
                setOpen(false);
                setEditor({});
              }}
            >
              <Plus size={16} aria-hidden="true" /> New {label.toLowerCase()}
            </Button>
          )}
        </div>
      </Modal>

      {preset && (
        <PresetEditor
          open={editor !== null}
          onClose={() => setEditor(null)}
          kind={preset}
          preset={editor?.preset}
          onSaved={() => setOpen(false)}
        />
      )}
    </>
  );
}
