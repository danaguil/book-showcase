import { useState } from 'react'
import { books } from './data/books'
import BookCarousel from './components/BookCarousel'
import BookInfo from './components/BookInfo'
import CustomCursor from './components/CustomCursor'

export default function App() {
  // The book in the centre of the shelf (the shelf reports it as it moves)
  const [activeIndex, setActiveIndex] = useState(0)
  const featuredBook = books[activeIndex]

  return (
    <main className="frame">
      {/* 1. Header */}
      <header className="header">
        <h1 className="header__title">Books I've Read</h1>
        <p className="header__intro">
          I started my reading hobby in late 2025, but became serious about it at the start of summer 2026.
          <br />
          Check out any of these for a great place to start.
        </p>
      </header>

      {/* 2. Book carousel (click a spine, drag or scroll to move around) */}
      <BookCarousel books={books} onActiveChange={setActiveIndex} />

      {/* 3. Featured book info and details row */}
      <BookInfo book={featuredBook} />

      {/* Custom ring cursor. global.css hides the normal cursor, so this must stay rendered */}
      <CustomCursor />
    </main>
  )
}