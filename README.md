# Books I've Read

A personal website that shows the books I've read on a **3D bookshelf**.
Books sit on the shelf with their spines facing out. The book in the middle
turns to show its front cover, and you can click it to flip it over and see
the back.

## What you can do

- **Scroll, drag, or click a spine** to slide the shelf. It loops forever.
- **Hover over a spine** and it lifts up a little.
- **Hover over the open book** and it tilts towards your mouse.
- **Click the open book** to flip it and read the back cover.
- Below the shelf you'll see the **author, title, date finished and rating**
  for the book in the middle.

## Run it on your computer

You need [Node.js](https://nodejs.org) installed.

```bash
npm install     # download the libraries (first time only)
npm run dev     # start the site, then open the link it prints
```

Other commands:

| Command | What it does |
|---------|--------------|
| `npm run build` | Makes the final website files in `dist/` |
| `npm run preview` | Shows the built site, to check it before publishing |
| `npm run lint` | Checks the code for common mistakes |
| `npm run book-model -- …` | Turns 3 book images into a 3D book (see below) |

## What it's built with

| Tool | What it's for |
|------|---------------|
| [Vite](https://vite.dev) | Runs the site while developing and builds it for publishing |
| [React](https://react.dev) + TypeScript | Builds the page out of components |
| [three.js](https://threejs.org) | Draws the 3D books |
| [React Three Fiber](https://r3f.docs.pmnd.rs) + [drei](https://drei.docs.pmnd.rs) | Lets three.js be written as React components, and loads the 3D models |
| Python script | Makes the 3D book files from photos of a book |

## How it was made, step by step

### 1. The page layout
[src/App.tsx](src/App.tsx) puts the page together from top to bottom:
heading → shelf → book details. The colours, the font
(Libertinus) and the sizes are in [src/styles/global.css](src/styles/global.css).

### 2. The list of books
Every book is one line in [src/data/books.ts](src/data/books.ts): author,
title, date finished, rating, notes, and how to draw it. **To add a book,
add a line here.**

A book can be drawn in three ways. The first one filled in is used:
1. `modelPath`: a 3D model file (`.glb`), the best-looking option
2. `coverImage` / `spineImage` / `backImage`: pictures stuck onto a plain box
3. nothing filled in: a grey placeholder box

### 3. The 3D shelf
- [BookCarousel.tsx](src/components/BookCarousel.tsx) creates the 3D area
  and its lighting, and handles scrolling and dragging.
- [Shelf.tsx](src/components/Shelf.tsx) is the **motion engine**. On every
  frame (about 60 times a second) it works out where each book should be:
  sliding, lifting, opening, tilting and flipping, all with smooth easing.
  The book list is repeated 5 times so the shelf can loop with no end.
- [Book3D.tsx](src/components/Book3D.tsx) draws one book in one of the three
  ways above. Each book also has an **invisible hitbox** that catches the
  mouse, so a book's own movement can't make it lose and regain the hover.
- [shelfState.ts](src/shelf/shelfState.ts) holds the shelf's live values
  (scroll position, which book is hovered, and so on) and the sizes. These
  values are kept outside React on purpose: they change every frame, and
  updating React that often would be slow.

The camera is set up so that **1 unit in 3D = 1 pixel on screen**, which
makes it easy to size the books like normal web elements (a book is 216px tall).

### 4. The custom cursor
[CustomCursor.tsx](src/components/CustomCursor.tsx) replaces the mouse
pointer with a ring. The ring shrinks over spines and buttons, and turns into
a red "FLIP" disc over the open book. The CSS hides the normal pointer, so
**`<CustomCursor />` must stay in App.tsx**, or there will be no cursor at all.
On touch screens the normal behaviour is used instead.

### 5. The 3D book models
Each 3D book is a `.glb` file in [public/models/](public/models/). It is made
from three images (front cover, spine and back cover) by
[scripts/make-book-glb.py](scripts/make-book-glb.py):

```bash
npm run book-model -- --front front.jpg --spine spine.jpg --back back.jpg --out public/models/my-book.glb
```

Then set that book's `modelPath` to `/models/my-book.glb` in `books.ts`.
The full guide is in [scripts/BOOK_MODELS.md](scripts/BOOK_MODELS.md).

## Lessons learned (bugs that were fixed)

- **Flickering book.** The first Troilus and Criseyde model shimmered when
  hovered. Inside the model, a solid "pages" block sat almost exactly behind
  the cover images. When two surfaces are that close, the graphics card can't
  tell which one is in front, so they flicker (this is called *z-fighting*).
  The model-making script now builds books with no surfaces stacked on top of
  each other. It checks every model and refuses to save one that could flicker.
- **Missing cursor.** The cursor vanished after `<CustomCursor />` was removed
  from App.tsx while the CSS was still hiding the normal pointer. It has been
  added back.

## Still to do

- Make the "Notes" button open the notes panel ([BottomSheet.tsx](src/components/BottomSheet.tsx))
- Optional VHS-style screen effect (step 5)
- Fill in real dates and ratings in `books.ts`, and make models for the remaining books

## Folder map

```
public/models/        3D book files (.glb)
scripts/              tool that turns book images into a .glb, plus its guide
src/App.tsx           the page
src/components/       shelf, 3D book, cursor, book info, notes panel
src/data/books.ts     the list of books
src/shelf/            shared shelf values and sizes
src/styles/           all the CSS
```
