// The logged-in user if a valid token was sent, else null. For endpoints
// that guests may call too but that show more to logged-in users.
const passport = require('passport');

module.exports = function optionalUser (req) {
  if (!req.headers.authorization) return Promise.resolve(null);
  return new Promise(resolve => {
    passport.authenticate('jwt', { session: false }, (err, user) => {
      resolve(!err && user ? user : null);
    })(req, {}, () => resolve(null));
  });
};
