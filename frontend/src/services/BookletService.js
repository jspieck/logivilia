import Api from '@/services/Api';

// Rätselhefte (backend/utils/booklets.js): printable sets of puzzles.
export default {
  // [{ slug, number, title, description, accent, puzzleCount, types,
  //    difficulty: [min, max], colorPrint, puzzles: [list puzzle] }]
  index () {
    return Api().get('booklets');
  },
  // One set: the summary plus puzzles (as players get them) and
  // solutions: { [puzzleId]: grid | table }
  show (slug) {
    return Api().get(`booklets/${encodeURIComponent(slug)}`);
  }
};
