// Shared, mutable state for the 3D shelf.
// It lives outside React on purpose: it changes every frame, and
// re-rendering React 60 times a second would be slow. The 3D scene,
// the drag/scroll handlers and the cursor all read/write it.

// Sizes in CSS pixels (1 unit in the 3D scene = 1px on screen).
export const H = 216 // book height
export const WS = 40 // spine width (book thickness)
export const D = 164 // cover width
export const GAP = 16 // gap between spines
export const SIDE = 65 // empty space either side of the open book
export const STEP = WS + GAP // distance between neighbouring spines
export const HEADROOM = 40 // extra canvas space above/below so the lifted book isn't cut off
export const PERSPECTIVE = 2200 // camera distance, like CSS `perspective: 2200px`
export const COPIES = 5 // the book list is repeated so the shelf can loop forever

export const shelf = {
  s: 0, // current scroll position, in "books"
  T: 0, // target scroll position
  total: 0, // number of 3D books on the shelf (books × COPIES)
  dragging: false,
  suppressClick: false, // true right after a drag, so letting go doesn't click a book
  hoverV: -1, // index of the hovered 3D book, or -1
  pointer: { x: 0, y: 0, inside: false }, // px from the canvas centre, y pointing up
  onCover: false, // is the pointer over the open book's cover?
  flipped: false, // is the open book turned round to its back?
}

// Wrap a relative position into the range -total/2 … +total/2
export function wrap(x: number, total: number) {
  const m = ((x % total) + total) % total
  return m > total / 2 ? m - total : m
}

// Is the pointer over a book that is NOT the open one?
export function isSpineHovered() {
  if (shelf.hoverV < 0 || !shelf.total) return false
  return Math.abs(wrap(shelf.hoverV - shelf.s, shelf.total)) > 0.5
}
