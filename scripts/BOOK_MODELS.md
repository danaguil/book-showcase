# Making a book model (.glb) from 3 images

Turns a **front cover**, **spine** and **back cover** image into a 3D book for
the shelf. It looks like `old-goriot.glb`, and it is built so it **cannot flicker**.

## 1. Prepare the images

| Image | What it should be |
|-------|-------------------|
| Front | The full front cover, upright, cropped to the edges of the book |
| Spine | The full spine, **standing upright** (taller than it is wide), title reading top-to-bottom, as on the shelf |
| Back  | The full back cover, upright, same size/shape as the front |

- Formats: **JPEG or PNG** only. Convert anything else first, for example:
  `sips -s format jpeg cover.webp --out cover.jpg`
- About 1024px tall is plenty. Bigger images only make the file heavier.
- The book's shape comes from the images: width from the front image, thickness
  from the spine image. Crop tightly, and the book will have the right proportions.

## 2. Run the script

public/
From the project folder:

```bash
npm run book-model -- \
  --front path/to/front.jpg \
  --spine path/to/spine.jpg \
  --back  path/to/back.jpg \
  --out   public/models/my-book.glb
```

(or the same arguments with `python3 scripts/make-book-glb.py`). It needs only
Python 3, with nothing to install.

Optional: `--edge-color "#e8e2cf"` changes the colour of the page edges
(default `#161616`, the dark edges of Old Goriot).

It prints something like:

```
Wrote public/models/my-book.glb (280 KB) - 4.29 x 7.00 x 0.58, no-flicker check passed.
```

## 3. Add it to the shelf

In [src/data/books.ts](../src/data/books.ts), set the book's `modelPath`:

```ts
{ id: 5, author: '…', title: '…', …, modelPath: '/models/my-book.glb', coverImage: '', spineImage: '', backImage: '' },
```

If you are replacing an existing .glb, **hard-refresh** the browser
(Cmd+Shift+R) so it doesn't show the old cached file.

## Why it never flickers

**The cause.** The shelf camera is about 2200 units away. At that distance the
GPU can't reliably tell which of two surfaces is in front when they sit almost
on top of each other. If two flat faces are parallel, overlap on screen, and
are very close together, they **z-fight**: each pixel randomly shows one or
the other, and the book shimmers whenever it moves. Hover moves the hovered
book *and* its neighbours, so the flicker showed up there.

The original `troilus-and-criseyde.glb` had a **solid "pages" box** inside
it. Its front, back and left faces sat a hair (0.2% of the book's height)
behind the front cover, back cover and spine images, covering exactly the same
area. That was the whole bug; the app code was fine.

**The fix.** The script builds every book as a hollow box with exactly six
faces:

```
front_cover · back_cover · spine · top_edge · bottom_edge · right_edge
```

Each face lies on its own plane, and faces only meet at their edges. Nothing
is stacked behind anything else, so there is nothing to z-fight. (Old Goriot's
edges are thin solid boxes, which still leave a strip behind the cover rim.
That's harmless on a dark cover, but this script removes it entirely, so light
covers are safe too.)

**The guarantee.** Before saving, the script checks every pair of faces. If
two parallel faces overlap and are closer than 1% of the book's height, it
**refuses to write the file** and tells you which faces clash:

```
Refusing to write a model that would flicker:
  front_cover and pages_front are only 0.01400 apart
```

It also leaves out the extras the broken file had (clearcoat, normal maps,
roughness maps) and uses the same plain image materials as Old Goriot.

### Rules for any book model (made by this script, by hand, or by another tool)

1. **No solid pages block behind the cover images.** Covers and spine are the
   outside of the book; there should be nothing directly behind them.
2. **No two parallel faces may overlap closer than ~1% of the book height.**
3. **Plain image materials only:** no clearcoat, normal or roughness maps.
4. Cover faces **+z** (towards the camera), spine faces **−x** (left), bottom
   at y = 0. The app rescales and centres the model, so the units don't matter.
