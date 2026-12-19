// The Admin audit log (AdminActions, audit B10). Every Admin action calls
// logAdminAction after it succeeded. A failed log write is reported in the
// server log but never fails the action itself.

const { AdminAction } = require('../models');

// Every action the log knows, so the cockpit can filter and label them.
const ACTIONS = Object.freeze([
  'puzzle.approve', 'puzzle.reject', 'puzzle.edit',
  'report.handle', 'commentReport.handle',
  'comment.release', 'comment.delete',
  'user.mute', 'user.unmute', 'user.blockPublish', 'user.unblockPublish', 'user.lock', 'user.unlock',
  'filter.add', 'filter.remove'
]);

/**
 * @param {{ id: number }} admin
 * @param {string} action one of ACTIONS
 * @param {{ type: string, id: number | null }} target
 * @param {object} [details]
 * @param {object} [options] e.g. { transaction }
 */
async function logAdminAction (admin, action, target, details = null, options = {}) {
  try {
    await AdminAction.create({
      action,
      targetType: target ? target.type : null,
      targetId: target && target.id != null ? target.id : null,
      details: details && Object.keys(details).length ? details : null,
      AdminId: admin ? admin.id : null
    }, options);
  } catch (err) {
    console.error(`[auditLog] could not log ${action}:`, err.message);
  }
}

module.exports = { logAdminAction, ACTIONS };
