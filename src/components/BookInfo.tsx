import type { Book } from '../data/books'

interface BookInfoProps {
  book: Book
}

// Author + title, then the details row underneath.
export default function BookInfo({ book }: BookInfoProps) {
  const handleNotesClick = () => {
    // LATER STEP: NOTES CLICK LOGIC GOES HERE
  }

  return (
    <section className="book-info">
      {/* Author and title */}
      <p className="book-info__author">{book.author}</p>
      <h2 className="book-info__title">{book.title}</h2>

      {/* Details row */}
      <div className="book-info__details">
        <span>Completed on: {book.completedOn}</span>
        <button type="button" className="text-button" onClick={handleNotesClick}>
          Notes
        </button>
        <span>Rating: {book.rating}/10</span>
      </div>
    </section>
  )
}