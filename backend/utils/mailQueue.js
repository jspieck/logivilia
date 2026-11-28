// Sends many e-mails one after another with a pause in between, so a batch
// (the weekly follow digest) does not flood the SMTP mailbox (netcup). Jobs
// live in memory: a restart drops what is still waiting. Single e-mails
// (password reset, review, comments) still go out directly via mailer.js.

const { sendMail } = require('./mailer');

// About 20 e-mails a minute.
const INTERVAL_MS = Number(process.env.MAIL_QUEUE_INTERVAL_MS) || 3000;

const queue = [];
let timer = null;

function schedule () {
  if (timer || !queue.length) return;
  timer = setTimeout(() => {
    timer = null;
    sendMail(queue.shift());
    schedule();
  }, INTERVAL_MS);
  if (typeof timer.unref === 'function') timer.unref();
}

/** Queues `mailOptions` ({ to, subject, text }) for sending. */
function enqueue (mailOptions) {
  queue.push(mailOptions);
  schedule();
}

/** Sends everything waiting right away (tests and scripts). */
function flush () {
  if (timer) clearTimeout(timer);
  timer = null;
  while (queue.length) sendMail(queue.shift());
}

const pending = () => queue.length;

module.exports = { enqueue, flush, pending, INTERVAL_MS };
