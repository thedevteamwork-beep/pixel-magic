import type { VideoModel, VideoShot } from "@/types/video-generator";
import { DEFAULT_SHOT_DURATION, MAX_SHOTS } from "@/components/video-generator/constants";

export type MultiShotState = {
  enabled: boolean;
  shots: VideoShot[];
  activeIndex: number;
};

export function defaultMultiShotState(): MultiShotState {
  return { enabled: false, shots: [], activeIndex: 0 };
}

let shotCounter = 0;
function nextShotId(): string {
  return `shot-${++shotCounter}`;
}

export function createShot(duration = DEFAULT_SHOT_DURATION, prompt = ""): VideoShot {
  return { id: nextShotId(), prompt, duration };
}

export function initMultiShot(prompt: string, duration: number): MultiShotState {
  return {
    enabled: true,
    shots: [createShot(duration, prompt)],
    activeIndex: 0,
  };
}

export function addShot(state: MultiShotState, model: VideoModel): MultiShotState {
  if (state.shots.length >= maxShots(model)) return state;
  const shots = [...state.shots, createShot()];
  return { ...state, shots, activeIndex: shots.length - 1 };
}

export function removeShot(state: MultiShotState, index: number): MultiShotState {
  if (state.shots.length <= 1) return state;
  const shots = state.shots.filter((_, i) => i !== index);
  const activeIndex = Math.min(state.activeIndex, shots.length - 1);
  return { ...state, shots, activeIndex };
}

export function updateShot(state: MultiShotState, index: number, patch: Partial<VideoShot>): MultiShotState {
  const shots = state.shots.map((shot, i) => (i === index ? { ...shot, ...patch } : shot));
  return { ...state, shots };
}

export function selectShot(state: MultiShotState, index: number): MultiShotState {
  return { ...state, activeIndex: Math.min(index, state.shots.length - 1) };
}

export function totalDuration(shots: readonly VideoShot[]): number {
  return shots.reduce((sum, shot) => sum + shot.duration, 0);
}

export function maxShots(model: VideoModel): number {
  return Math.min(model.maxShots, MAX_SHOTS);
}

export function canAddShot(state: MultiShotState, model: VideoModel): boolean {
  return state.shots.length < maxShots(model);
}

export function validateShots(shots: readonly VideoShot[], model: VideoModel): string | null {
  if (shots.length < 1) return "Add at least one shot.";
  const empty = shots.findIndex((s) => !s.prompt.trim());
  if (empty >= 0) return `Shot ${empty + 1} needs a prompt.`;
  const total = totalDuration(shots);
  const maxDur = model.durations[model.durations.length - 1] ?? 15;
  if (total > maxDur) return `Total duration (${total}s) exceeds the ${maxDur}s limit. Shorten your shots.`;
  if (total < (model.durations[0] ?? 3)) return `Total duration must be at least ${model.durations[0] ?? 3}s.`;
  return null;
}

export function fitShotsToModel(state: MultiShotState, model: VideoModel): MultiShotState {
  if (!model.multiShot) return { ...state, enabled: false };
  const max = maxShots(model);
  const shots = state.shots.slice(0, max).map((shot) => ({
    ...shot,
    duration: Math.max(model.durations[0] ?? 3, Math.min(shot.duration, model.durations[model.durations.length - 1] ?? 15)),
  }));
  return { ...state, shots, activeIndex: Math.min(state.activeIndex, shots.length - 1) };
}

export function collapseToSingle(state: MultiShotState): { prompt: string; duration: number } {
  return {
    prompt: state.shots[0]?.prompt ?? "",
    duration: totalDuration(state.shots),
  };
}
