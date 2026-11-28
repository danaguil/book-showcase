import { useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import type { Book } from '../data/books'
import Shelf from './Shelf'
import { shelf, STEP } from '../shelf/shelfState'

interface BookCarouselProps {
  books: Book[]
  onActiveChange: (index: number) => void
}

// The 3D shelf: one canvas for all the books, plus drag and wheel input.
export default function BookCarousel({ books, onActiveChange }: BookCarouselProps) {
  const sectionRef = useRef<HTMLElement>(null)

  // Mouse wheel / trackpad scrolls the shelf (needs a non-passive listener
  // so we can stop the page from scrolling at the same time)
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    let snapTimer = 0
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      shelf.T += (delta / STEP) * 0.5
      shelf.flipped = false
      clearTimeout(snapTimer)
      snapTimer = window.setTimeout(() => (shelf.T = Math.round(shelf.T)), 160)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
      clearTimeout(snapTimer)
    }
  }, [])

  // Track the pointer relative to the canvas centre (for the tilt)
  const trackPointer = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect()
    shelf.pointer.x = e.clientX - (rect.left + rect.width / 2)
    shelf.pointer.y = rect.top + rect.height / 2 - e.clientY
    shelf.pointer.inside = true
  }

  // Drag to scrub the shelf
  const startDrag = (e: React.PointerEvent) => {
    const startX = e.clientX
    const startT = shelf.T
    let moved = false

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX
      if (!moved && Math.abs(dx) > 5) {
        moved = true
        shelf.dragging = true
        shelf.flipped = false
      }
      if (moved) shelf.T = startT - dx / STEP
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (!moved) return
      shelf.dragging = false
      shelf.T = Math.round(shelf.T)
      shelf.suppressClick = true // don't treat letting go as a click
      setTimeout(() => (shelf.suppressClick = false), 0)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <section
      ref={sectionRef}
      className="carousel"
      aria-label="Book shelf"
      onPointerDown={startDrag}
      onPointerMove={trackPointer}
      onPointerLeave={() => (shelf.pointer.inside = false)}
    >
      <Canvas flat dpr={[1, 2]}>
        {/* Lighting: soft overall light + a key light from the front right.
            Tuned so a face pointing at the camera shows its true colour
            (grey boxes stay #CCCCCC); side faces come out a little darker. */}
        <ambientLight intensity={2.2} />
        <directionalLight position={[600, 800, 2000]} intensity={1.1} />

        <Shelf books={books} onActiveChange={onActiveChange} />

        {/* STEP 5: VHS EFFECT (postprocessing: Noise, Scanline, ChromaticAberration, Glitch) GOES HERE */}
        {/* <VhsEffect /> VHS effect over the whole shelf (remove this line to turn it off) */}
      
      </Canvas>
    </section>
  )
}
