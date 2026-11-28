import { Suspense, useMemo, type ReactNode, type Ref } from 'react'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Book } from '../data/books'
import { H, WS, D } from '../shelf/shelfState'

// One book, drawn in its own "local" space:
//   cover faces +z (towards the camera), spine faces -x (left),
//   centred on (0, 0, 0). The Shelf turns and moves it.
//
// Three ways to draw a book, picked from the data:
//   1. modelPath   -> your .glb model
//   2. images      -> a box with the cover/spine/back images on it
//   3. nothing yet -> a plain grey box
//
// Every book has a still, invisible hitbox that receives the pointer, plus
// a "lift" group holding what you see. The Shelf animates only the lift
// group (via `liftRef`), so hover animations never pull the hit area out
// from under the cursor.

const GREY = '#cccccc'
const PAGES = '#e8e2cf' // colour of the page edges on image books

type LiftRef = Ref<THREE.Group>

export default function Book3D({ book, liftRef }: { book: Book; liftRef?: LiftRef }) {
  const placeholder = (
    <BoxBook liftRef={liftRef}>
      <PlaceholderBook />
    </BoxBook>
  )

  if (book.modelPath) {
    return (
      <Suspense fallback={placeholder}>
        <ModelBook path={book.modelPath} liftRef={liftRef} />
      </Suspense>
    )
  }
  if (book.coverImage || book.spineImage || book.backImage) {
    return (
      <Suspense fallback={placeholder}>
        <BoxBook liftRef={liftRef}>
          <ImageBook book={book} />
        </BoxBook>
      </Suspense>
    )
  }
  return placeholder
}

// Invisible box that is the book's pointer target
function Hitbox({ size }: { size: [number, number, number] }) {
  return (
    <mesh>
      <boxGeometry args={size} />
      <meshBasicMaterial visible={false} />
    </mesh>
  )
}

// Ignore the pointer on this object (raycast does nothing)
const noRaycast = () => {}

// 1. A .glb model, scaled to the shelf's book height and centred
function ModelBook({ path, liftRef }: { path: string; liftRef?: LiftRef }) {
  const { scene } = useGLTF(path)

  const { model, scale, offset, hitSize } = useMemo(() => {
    // Own copy per book: the looping shelf shows the same model several times
    const model = scene.clone(true)
    // The model has several meshes (covers, spine, pages); if each one took the
    // pointer, moving across them would fire out/over and restart the hover.
    // Only the hitbox below receives the pointer.
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.raycast = noRaycast
    })

    const box = new THREE.Box3().setFromObject(model)
    const size = box.getSize(new THREE.Vector3())
    const scale = H / size.y
    const offset = box.getCenter(new THREE.Vector3()).multiplyScalar(-scale)
    const hitSize: [number, number, number] = [size.x * scale, size.y * scale, size.z * scale]
    return { model, scale, offset, hitSize }
  }, [scene])

  return (
    <group>
      <Hitbox size={hitSize} />
      <group ref={liftRef}>
        <primitive object={model} scale={scale} position={offset} />
      </group>
    </group>
  )
}

// Image and placeholder books: a still hitbox the size of the book, with the
// visible box in the lift group. (The visible box still takes the pointer too,
// but the still hitbox always covers the book's resting spot.)
function BoxBook({ liftRef, children }: { liftRef?: LiftRef; children: ReactNode }) {
  return (
    <group>
      <Hitbox size={[D, H, WS]} />
      <group ref={liftRef}>{children}</group>
    </group>
  )
}

// 2. A box with images on its faces
function ImageBook({ book }: { book: Book }) {
  const keys = (['coverImage', 'spineImage', 'backImage'] as const).filter((k) => book[k])
  const loaded = useTexture(keys.map((k) => book[k]))

  const tex = useMemo(() => {
    const map: Partial<Record<(typeof keys)[number], THREE.Texture>> = {}
    keys.forEach((k, i) => {
      loaded[i].colorSpace = THREE.SRGBColorSpace // show image colours correctly
      map[k] = loaded[i]
    })
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  return (
    <mesh>
      <boxGeometry args={[D, H, WS]} />
      {/* Box faces in three.js order: right, left, top, bottom, front, back */}
      <meshStandardMaterial attach="material-0" color={PAGES} />
      <meshStandardMaterial attach="material-1" map={tex.spineImage ?? null} color={tex.spineImage ? 'white' : GREY} />
      <meshStandardMaterial attach="material-2" color={PAGES} />
      <meshStandardMaterial attach="material-3" color={PAGES} />
      <meshStandardMaterial attach="material-4" map={tex.coverImage ?? null} color={tex.coverImage ? 'white' : GREY} />
      <meshStandardMaterial attach="material-5" map={tex.backImage ?? null} color={tex.backImage ? 'white' : GREY} />
    </mesh>
  )
}

// 3. Grey placeholder box
function PlaceholderBook() {
  return (
    <mesh>
      <boxGeometry args={[D, H, WS]} />
      <meshStandardMaterial color={GREY} />
    </mesh>
  )
}
