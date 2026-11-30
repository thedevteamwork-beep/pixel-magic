/** Room left between the page's last content and the docked composer. */
export const DOCK_GAP = 16;

/**
 * Whether the hero's composer should dock at the bottom of the screen: once its place has scrolled up under the header,
 * or while its place is cut off below the fold (short screens), so Generate is always in reach.
 */
export function shouldDock(place: { top: number; bottom: number }, header: number, viewportHeight: number): boolean {
  return place.bottom <= header || place.bottom > viewportHeight;
}

/** The space the page keeps free at its bottom for the docked composer. */
export function dockSpace(height: number, bottom: number): number {
  return Math.ceil(height) + bottom + DOCK_GAP;
}
