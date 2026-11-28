// Shape of a single book entry
export interface Book {
  id: number
  author: string
  title: string
  completedOn: string // display string, e.g. "Sept. 10, 2026"
  rating: number // out of 10
  notes: string
  // How the book is drawn on the shelf (first one that's filled in wins):
  modelPath: string // 1. a .glb model, e.g. "/models/old-goriot.glb"
  coverImage: string // 2. or images on a box, e.g. "/images/covers/fairy-tale.jpg"
  spineImage: string //    e.g. "/images/spines/fairy-tale.jpg"
  backImage: string //     e.g. "/images/backs/fairy-tale.jpg"
  //                      3. nothing filled in -> grey box
}

// Add real image/model paths here later
export const books: Book[] = [
  // TODO: fill in your real completion date and rating.
  { id: 1, author: 'Honoré de Balzac', title: 'Old Goriot', completedOn: 'Nov 24, 2026', rating: 0, notes: '', modelPath: '/models/old-goriot.glb', coverImage: '', spineImage: '', backImage: '' },
  { id: 2, author: 'Chaucer', title: 'Trolius and Criseyde', completedOn: 'Oct 12, 2026', rating: 9, notes: '', modelPath: '/models/troilus-and-criseyde.glb', coverImage: '', spineImage: '', backImage: '' },
  { id: 3, author: 'The Picture of Dorian Gray', title: 'Oscar Wilde', completedOn: 'Sept 20, 2026', rating: 6, notes: '', modelPath: 'public/models/dorian-gray.glb', coverImage: '', spineImage: '', backImage: '' },
  { id: 4, author: 'Stephen King', title: 'Fairy Tale', completedOn: 'Sept. 10, 2026', rating: 8, notes: '', modelPath: 'public/models/fairy-tale.glb', coverImage: '', spineImage: '', backImage: '' },
]
