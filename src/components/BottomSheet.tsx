import type { Book } from '../data/books';

interface BottomSheetProps {
  book: Book;
  onClose: () => void;
  onUpdate: (updates: Partial<Book>) => void;
}

export function BottomSheet({ book, onClose, onUpdate }: BottomSheetProps) {
  return (
    <>
      {/* Dark overlay – click to close */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.4)',
          zIndex: 10,
        }}
      />

      {/* The actual sheet holding title and notes section */}
      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          background: 'white',
          borderTopLeftRadius: 16,
          borderTopRightRadius: 16,
          padding: 20,
          zIndex: 11,
          maxHeight: '70vh',
          overflowY: 'auto',
        }}
      >
        {/* Title Block Section */}
        <label style={{ display: 'block', marginBottom: 12 }}>
          <div style={{ fontSize: 14, marginBottom: 4, color: '#555' }}>Title</div>
          <input
            value={book.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            style={{
              width: '100%',
              padding: '8px 12px',
              fontSize: 16,
              border: '1px solid #ddd',
              borderRadius: 6,
            }}
          />
        </label>

        {/* Notes Block Section */}
        <label style={{ display: 'block', marginBottom: 16 }}>
          <div style={{ fontSize: 14, marginBottom: 4, color: '#555' }}>Notes</div>
          <textarea
            value={book.notes}
            onChange={(e) => onUpdate({ notes: e.target.value })}
            rows={6}
            style={{
              width: '100%',
              padding: '8px 12px',
              fontSize: 16,
              border: '1px solid #ddd',
              borderRadius: 6,
              resize: 'vertical',
            }}
          />
        </label>

        <button onClick={onClose}>Close</button>
      </div>
    </>
  );
}
