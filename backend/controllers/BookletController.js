// Rätselhefte (printable puzzle sets, utils/booklets.js). Open to everyone.

const { sendError } = require('../utils/apiError');
const { bookletList, bookletDetail } = require('../utils/booklets');

module.exports = {
  // GET /booklets - every offered set with its puzzles (list columns only)
  async index (req, res) {
    try {
      res.send(await bookletList());
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'BOOKLET_FETCH_FAILED');
    }
  },

  // GET /booklets/:slug - one set: its puzzles as players get them, plus the
  // solutions for the last pages.
  async show (req, res) {
    try {
      const booklet = await bookletDetail(String(req.params.slug));
      if (!booklet) return sendError(res, 404, 'BOOKLET_NOT_FOUND');
      res.send(booklet);
    } catch (err) {
      console.error(err);
      sendError(res, 500, 'BOOKLET_FETCH_FAILED');
    }
  }
};
