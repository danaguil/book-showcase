import { useEffect, useRef } from 'react'
import { shelf, isSpineHovered } from '../shelf/shelfState'

// Large ring cursor that follows the mouse (mouse/trackpad only, not touch).
//   default  -> ring + dot
//   spine    -> ring shrinks over a book on the shelf
//   btn      -> ring shrinks more over buttons
//   open     -> red filled disc saying "FLIP" over the open book
export default function CustomCursor() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(pointer: fine)').matches) return

    let mx = -100, my = -100 // real mouse position
    let cx = mx, cy = my // smoothed cursor position
    let overButton = false
    let mode = ''
    let last = performance.now()
    let raf = 0

    const onMove = (e: PointerEvent) => {
      mx = e.clientX
      my = e.clientY
      overButton = !!(e.target as Element).closest?.('button, a')
    }

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const k = 1 - Math.exp(-16 * dt)
      cx += (mx - cx) * k
      cy += (my - cy) * k
      el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`

      const next = shelf.onCover ? 'open' : isSpineHovered() ? 'spine' : overButton ? 'btn' : ''
      if (next !== mode) {
        mode = next
        el.dataset.mode = mode
      }
      raf = requestAnimationFrame(loop)
    }

    window.addEventListener('pointermove', onMove)
    raf = requestAnimationFrame(loop)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div ref={ref} className="cursor" aria-hidden="true">
      <span className="cursor__ring" />
      <span className="cursor__dot" />
      <span className="cursor__label">FLIP</span>
    </div>
  )
}
