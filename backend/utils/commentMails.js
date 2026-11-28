// E-mails about comments (Settings › Benachrichtigungen):
//  - "Antwort auf meinen Kommentar": the author of the comment that was
//    answered (notifications.reply),
//  - "Neuer Kommentar zu meinem Rätsel": the puzzle's author, at most one
//    e-mail a day per puzzle (Puzzles.commentMailAt; notifications.comment).
// Someone who gets the reply e-mail does not get the comment e-mail for the
// same comment too. Only verified addresses get these, never the commenter
// themself. Sending never fails the request (utils/mailer.js).

const config = require('../config/config');
const { User, Comment } = require('../models');
const { mailText } = require('./mails');
const { sendMail } = require('./mailer');
const { localeOf, settingsOf } = require('./userSettings');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const EXCERPT = 500;
const RECIPIENT_ATTRIBUTES = ['id', 'email', 'emailVerified', 'preferences', 'notifications'];

// The frontend sends comment text URI-encoded.
function plainText (text) {
  let plain = String(text || '');
  try { plain = decodeURIComponent(plain); } catch { /* keep as is */ }
  return plain.length > EXCERPT ? `${plain.slice(0, EXCERPT)}…` : plain;
}

const canMail = (user, kind) => user && user.email && user.emailVerified && settingsOf(user).notifications[kind];

function send (kind, recipient, { puzzle, author, text }) {
  const { appUrl } = config.mail;
  sendMail({
    to: recipient.email,
    ...mailText(kind, localeOf(recipient), {
      name: puzzle.name || `#${puzzle.id}`,
      author: author.username,
      text: plainText(text),
      link: `${appUrl}/puzzle/${puzzle.id}#comment-area`,
      settings: `${appUrl}/user/${recipient.id}/einstellungen/benachrichtigungen`
    })
  });
}

/**
 * After `comment` by `author` on `puzzle` (a Puzzle instance with id, name,
 * UserId, commentMailAt) was saved.
 */
async function notifyOfComment (comment, puzzle, author) {
  try {
    let repliedTo = null;
    if (comment.replyId > 0) {
      const parent = await Comment.findOne({
        where: { id: comment.replyId, PuzzleId: puzzle.id }, attributes: ['id', 'UserId']
      });
      if (parent && parent.UserId && parent.UserId !== author.id) {
        const recipient = await User.findByPk(parent.UserId, { attributes: RECIPIENT_ATTRIBUTES });
        if (canMail(recipient, 'reply')) {
          send('commentReply', recipient, { puzzle, author, text: comment.text });
          repliedTo = recipient.id;
        }
      }
    }
    const ownerId = puzzle.UserId;
    if (!ownerId || ownerId === author.id || ownerId === repliedTo) return;
    const last = puzzle.commentMailAt ? new Date(puzzle.commentMailAt).getTime() : 0;
    if (Date.now() - last < ONE_DAY_MS) return;
    const owner = await User.findByPk(ownerId, { attributes: RECIPIENT_ATTRIBUTES });
    if (!canMail(owner, 'comment')) return;
    send('commentNew', owner, { puzzle, author, text: comment.text });
    await puzzle.update({ commentMailAt: new Date() }, { hooks: false });
  } catch (err) {
    console.error('Comment mail failed:', err.message);
  }
}

module.exports = { notifyOfComment, plainText };
