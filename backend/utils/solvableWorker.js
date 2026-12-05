// Worker thread for solvableCheck.js: runs a plugin's solver work (the
// uniqueness solvers, up to 3 s each, and player hints) away from the
// request thread.
// Messages in: { id, task: 'checkSolvable' | 'assist', type, data, kind?, state? }.
// Messages out: { id, result } or { id, error }.

const { parentPort } = require('worker_threads');
const puzzles = require('../puzzles');

parentPort.on('message', async ({ id, task = 'checkSolvable', type, data, kind, state }) => {
  try {
    await puzzles.ready;
    const plugin = puzzles.getPlugin(type);
    let result = null;
    if (task === 'assist') {
      result = plugin.assist ? plugin.assist(data, kind, state) : null;
    } else {
      result = plugin.checkSolvable ? plugin.checkSolvable(data) : null;
    }
    parentPort.postMessage({ id, result: result || null });
  } catch (err) {
    parentPort.postMessage({ id, error: err && err.message ? err.message : String(err) });
  }
});
