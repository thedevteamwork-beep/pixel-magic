/** Which blocks the library shows for a tab. The Uploads tab always offers "Upload media", even when its list failed. */
export function visibleParts(tabId: string, status: "loading" | "ready" | "error", count: number) {
  const uploadTile = tabId === "uploads";
  return {
    grid: uploadTile || status !== "error",
    uploadTile,
    error: status === "error",
    loading: status === "loading",
    empty: status === "ready" && count === 0,
  };
}
