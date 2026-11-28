import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Book } from '../data/books'
import Book3D from './Book3D'
import { shelf, wrap, H, WS, D, GAP, SIDE, STEP, COPIES, PERSPECTIVE } from '../shelf/shelfState'

interface ShelfProps {
  books: Book[]
  onActiveChange: (index: number) => void
}

const DEG = Math.PI / 180
const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Smooth 0→1 curve
const smoothstep = (x: number) => x * x * (3 - 2 * x)
// Frame-rate-independent easing factor
const ease = (k: number, dt: number) => 1 - Math.exp(-k * dt)
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

// Horizontal position of a book `r` places from the centre.
// Spines step by STEP; the open book pushes its neighbours apart.
const EXTRA = D - WS + 2 * (SIDE - GAP)
function bump(r: number) {
  if (Math.abs(r) >= 1) return Math.sign(r) * 0.5
  return (r + Math.sin(Math.PI * r) / Math.PI) / 2
}
const xFor = (r: number) => r * STEP + EXTRA * bump(r)

// Scratch objects for the per-frame lift maths
const _q = new THREE.Quaternion()
const _up = new THREE.Vector3()

// The whole looping shelf. Lives inside the <Canvas>.
export default function Shelf({ books, onActiveChange }: ShelfProps) {
  const n = books.length
  const total = n * COPIES

  const groups = useRef<(THREE.Group | null)[]>([])
  const liftGroups = useRef<(THREE.Group | null)[]>([]) // visible part of each book
  const lifts = useRef<number[]>(new Array(total).fill(0))
  const tilt = useRef({ x: 0, y: 0 })
  const flip = useRef(0)
  const active = useRef(-1)

  // Start on book 0, in the middle copy of the list
  useState(() => {
    shelf.total = total
    shelf.s = shelf.T = Math.floor(COPIES / 2) * n
  })

  // Camera set up like CSS perspective: at z = 0, 1 unit = 1 screen pixel
  const { size, camera } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = (2 * Math.atan(size.height / 2 / PERSPECTIVE)) / DEG
    cam.position.set(0, 0, PERSPECTIVE)
    cam.near = 1
    cam.far = PERSPECTIVE * 3
    cam.updateProjectionMatrix()
  }, [size, camera])

  // ===== Motion engine: runs every frame =====
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)

    // 1. Spring the scroll position towards the target
    const k = reducedMotion ? 1000 : shelf.dragging ? 18 : 5.2
    shelf.s += (shelf.T - shelf.s) * ease(k, dt)
    if (Math.abs(shelf.T - shelf.s) < 1e-4) shelf.s = shelf.T

    // Keep numbers small after lots of scrolling (shift by whole loops)
    if (Math.abs(shelf.s) > 4 * total) {
      const shift = Math.round(shelf.s / total) * total
      shelf.s -= shift
      shelf.T -= shift
    }

    // 2. Tell React when the centre book changes (updates the title below)
    const a = ((Math.round(shelf.s) % n) + n) % n
    if (a !== active.current) {
      active.current = a
      onActiveChange(a)
    }

    // 3. Tilt the open book towards the cursor
    const p = shelf.pointer
    const settled = Math.abs(shelf.T - shelf.s) < 0.3
    shelf.onCover = p.inside && settled && Math.abs(p.x) < 0.55 * D && Math.abs(p.y) < 0.55 * H
    const targetY = shelf.onCover ? clamp(p.x / (0.55 * D), -1, 1) * 9 : p.inside ? (p.x / size.width) * 5 : 0
    const targetX = shelf.onCover ? -clamp(p.y / (H / 2), -1, 1) * 6 : 0
    tilt.current.x += (targetX - tilt.current.x) * ease(7, dt)
    tilt.current.y += (targetY - tilt.current.y) * ease(7, dt)

    // 4. Flip to the back cover (eases between 0 and 1)
    flip.current += ((shelf.flipped ? 1 : 0) - flip.current) * ease(reducedMotion ? 1000 : 6, dt)

    // 5. Place every book
    const maxX = size.width / 2 + 1.5 * D
    for (let v = 0; v < total; v++) {
      const g = groups.current[v]
      if (!g) continue

      const r = wrap(v - shelf.s, total) // places from the centre
      const x = xFor(r)
      g.visible = Math.abs(x) < maxX // skip books far off-screen
      if (!g.visible) continue

      // Hovered spines rise a little
      const liftTarget = shelf.hoverV === v && Math.abs(r) > 0.5 ? 1 : 0
      lifts.current[v] += (liftTarget - lifts.current[v]) * ease(reducedMotion ? 1000 : 12, dt)
      const lift = lifts.current[v]

      // How "open" this book is: 1 at the centre, 0 for spines
      const o = smoothstep(Math.max(0, 1 - Math.abs(r)))

      g.position.set(x, o * 0.025 * H, o * 0.2 * H)
      g.rotation.set(
        tilt.current.x * o * DEG,
        (90 * (1 - o) + tilt.current.y * o) * DEG - Math.PI * flip.current * o,
        4.5 * o * DEG, // the open book leans slightly
        'ZXY',
      )

      // The lift moves only the visible book, straight up on screen. The
      // hitbox stays put, so the cursor can't fall off a rising spine's
      // bottom edge and start an on/off hover loop.
      const lg = liftGroups.current[v]
      if (lg) {
        _q.setFromEuler(g.rotation).invert()
        lg.position.copy(_up.set(0, lift * 0.045 * H, 0).applyQuaternion(_q))
      }
    }
  })

  return (
    <>
      {Array.from({ length: total }, (_, v) => (
        <group
          key={v}
          ref={(el) => {
            groups.current[v] = el
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            shelf.hoverV = v
          }}
          onPointerOut={(e) => {
            e.stopPropagation()
            if (shelf.hoverV === v) shelf.hoverV = -1
          }}
          onClick={(e) => {
            e.stopPropagation()
            if (shelf.suppressClick) return
            const r = wrap(v - shelf.s, total)
            if (Math.abs(r) < 0.5) {
              shelf.flipped = !shelf.flipped // open book: flip to the back
            } else {
              shelf.T = Math.round(shelf.T + r) // spine: glide it to the centre
              shelf.flipped = false
            }
          }}
        >
          <Book3D
            book={books[v % n]}
            liftRef={(el) => {
              liftGroups.current[v] = el
            }}
          />
        </group>
      ))}
    </>
  )
}
