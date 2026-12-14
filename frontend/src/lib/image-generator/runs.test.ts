import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import type { ImageRun } from "@/types/image-generator";
import { generationError, pruneRuns, runningCount, runsBeforeNew } from "./runs";

function run(id: string, status: ImageRun["status"], seen = false): ImageRun {
  return {
    id,
    jobId: null,
    prompt: id,
    modelName: "Model",
    count: 1,
    ratio: "1:1",
    startedAt: 0,
    status,
    error: null,
    canRetry: true,
    seen,
  };
}

describe("pruneRuns", () => {
  it("forgets seen results that aren't on the canvas", () => {
    const runs = [run("c", "running"), run("b", "done", true), run("a", "done")];
    expect(pruneRuns(runs, "c").map((item) => item.id)).toEqual(["c", "a"]);
  });
});

describe("runsBeforeNew", () => {
  it("lets finished runs go to History when another starts, keeping running and failed ones", () => {
    const runs = [run("d", "done"), run("c", "done", true), run("b", "failed"), run("a", "running")];
    expect(runsBeforeNew(runs).map((item) => item.id)).toEqual(["b", "a"]);
  });
});

describe("runningCount", () => {
  it("counts only runs still being made", () => {
    expect(runningCount([run("a", "running"), run("b", "failed"), run("c", "done"), run("d", "running")])).toBe(2);
  });
});

describe("generationError", () => {
  it("explains the running limit with what to do", () => {
    const error = new ApiError(429, "TOO_MANY_ACTIVE_JOBS", "Too many active jobs");
    expect(generationError(error)).toMatch(/Retry when one finishes/);
  });
});
